import { newId } from '../lib/ids'

/**
 * Menu photo extraction provider interface.
 * Without a configured endpoint there is no AI extraction and the app says
 * so plainly. Results are never faked. Every extracted row must be
 * confirmed by the owner before it goes live.
 */
export interface ExtractedRow {
  id: string
  category: string
  name: string
  priceRupees: number
  confidence: number
  confirmed: boolean
}

export interface ExtractionProvider {
  readonly configured: boolean
  extract(file: File): Promise<ExtractedRow[]>
}

class ManualOnlyProvider implements ExtractionProvider {
  readonly configured = false
  async extract(): Promise<ExtractedRow[]> {
    throw new Error('Menu photo reading is not connected yet. Add items by typing or paste your menu list below.')
  }
}

class HttpVisionProvider implements ExtractionProvider {
  readonly configured = true
  private readonly endpoint: string
  constructor(endpoint: string) {
    this.endpoint = endpoint
  }

  async extract(file: File): Promise<ExtractedRow[]> {
    const form = new FormData()
    form.append('menu', file)
    const response = await fetch(this.endpoint, { method: 'POST', body: form })
    if (!response.ok) throw new Error('Menu photo could not be read. Check the photo and try again, or add items by typing.')
    const data: unknown = await response.json()
    if (!Array.isArray(data)) throw new Error('Menu photo reading returned an unexpected result.')
    return normalizeExtractedRows(data)
  }
}

export function createExtractionProvider(): ExtractionProvider {
  const endpoint = import.meta.env.VITE_EXTRACTION_ENDPOINT as string | undefined
  return endpoint ? new HttpVisionProvider(endpoint) : new ManualOnlyProvider()
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9'
}

const SEPARATORS = new Set([' ', '\t', '\r', '\f', '\v', ',', '-', ':', ';', '.'])
const BULLETS = new Set(['-', '*', '>', '•', '·'])

/** Clean an item or category name: collapse spaces, drop bullets and edge separators. */
export function cleanMenuName(value: string): string {
  let name = value.replace(/\s+/g, ' ').trim()
  while (name.length > 0 && (BULLETS.has(name[0]) || SEPARATORS.has(name[0]))) {
    name = name.slice(1).trimStart()
  }
  let end = name.length
  while (end > 0 && SEPARATORS.has(name[end - 1])) end -= 1
  return name.slice(0, end).trim()
}

function normalizeCategory(value: unknown): string {
  if (typeof value !== 'string') return 'Menu'
  const category = cleanMenuName(value)
  return category.length > 0 ? category : 'Menu'
}

/** Confidence clamps to 0 to 1. Missing or NaN confidence counts as 0.5. */
export function normalizeConfidence(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0.5
  return Math.min(1, Math.max(0, value))
}

/**
 * Parse a price value from a provider row. Numbers keep their paisa
 * decimals. Strings may carry thousands separators, an Rs or PKR prefix,
 * and a trailing /- marker. Anything unusable counts as zero.
 */
export function parsePriceValue(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.max(0, value) : 0
  if (typeof value !== 'string') return 0
  let text = value.trim()
  if (text.endsWith('/-')) text = text.slice(0, -2).trim()
  const lower = text.toLowerCase()
  for (const prefix of ['rs.', 'rs', 'pkr']) {
    if (lower.startsWith(prefix)) {
      text = text.slice(prefix.length).trim()
      break
    }
  }
  const cleaned = text.replaceAll(',', '')
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return 0
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0
}

/**
 * Normalize raw provider rows into safe extracted rows. Non-object rows
 * and rows without a usable string name are dropped. Every row gets a
 * unique id. Category, price, and confidence are made safe as above.
 */
export function normalizeExtractedRows(data: unknown): ExtractedRow[] {
  if (!Array.isArray(data)) return []
  const rows: ExtractedRow[] = []
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    if (typeof row.name !== 'string') continue
    const name = cleanMenuName(row.name)
    if (name.length === 0) continue
    rows.push({
      id: newId(),
      category: normalizeCategory(row.category),
      name,
      priceRupees: parsePriceValue(row.priceRupees ?? row.price),
      confidence: normalizeConfidence(row.confidence),
      confirmed: false,
    })
  }
  return rows
}

function stripTrailingChars(value: string, chars: Set<string>): string {
  let end = value.length
  while (end > 0 && chars.has(value[end - 1])) end -= 1
  return value.slice(0, end)
}

const SPACE_AND_COMMA = new Set([' ', '\t', '\r', '\f', '\v', ','])

/** Validate a trailing price token like 450, 1,250, or 1,250.50. */
function parsePriceToken(token: string): number | null {
  if (token.length === 0 || !isDigit(token[0]) || !isDigit(token[token.length - 1])) return null
  const dotIndex = token.indexOf('.')
  if (dotIndex !== token.lastIndexOf('.')) return null
  const integerPart = dotIndex === -1 ? token : token.slice(0, dotIndex)
  const decimalPart = dotIndex === -1 ? '' : token.slice(dotIndex + 1)
  if (decimalPart.length > 0 && ![...decimalPart].every(isDigit)) return null
  for (let i = 0; i < integerPart.length; i += 1) {
    const char = integerPart[i]
    if (isDigit(char)) continue
    const commaBetweenDigits =
      char === ',' && i > 0 && i < integerPart.length - 1 && isDigit(integerPart[i - 1]) && isDigit(integerPart[i + 1])
    if (!commaBetweenDigits) return null
  }
  const value = Number(token.replaceAll(',', ''))
  return Number.isFinite(value) ? value : null
}

function currencySuffixLength(core: string): number {
  const lower = core.toLowerCase()
  if (lower.endsWith('rs.')) return 3
  if (lower.endsWith('pkr')) return 3
  if (lower.endsWith('rs')) return 2
  return 0
}

/**
 * Split a trailing price off a menu line without a backtracking regex.
 * Accepts "Zinger Burger, 450", "Chai 100", "Family Deal 1,250",
 * "Burger Rs.450", "Burger Rs 450.50", and "Chai 250/-". Decimal paisa
 * is preserved. Returns null when there is no trailing price, when the
 * price is glued to the name ("Burger450"), or when no name remains.
 */
function splitTrailingPrice(line: string): { name: string; priceRupees: number } | null {
  let text = line.trim()
  if (text.endsWith('/-')) text = text.slice(0, -2).trimEnd()
  let numberStart = text.length
  while (numberStart > 0) {
    const char = text[numberStart - 1]
    if (!isDigit(char) && char !== ',' && char !== '.') break
    numberStart -= 1
  }
  if (numberStart === text.length || numberStart === 0) return null
  // In "Rs.450" the scan eats the currency dot into the token. Give it
  // back to the prefix so the currency suffix check can see "Rs.".
  if (text[numberStart] === '.' && text.slice(0, numberStart).toLowerCase().endsWith('rs')) {
    numberStart += 1
  }
  const priceRupees = parsePriceToken(text.slice(numberStart))
  if (priceRupees === null) return null

  const prefix = text.slice(0, numberStart)
  const core = stripTrailingChars(prefix, SPACE_AND_COMMA)
  const currencyLength = currencySuffixLength(core)
  let nameRaw: string
  if (currencyLength > 0) {
    const beforeCurrency = core.slice(0, core.length - currencyLength)
    const separated =
      beforeCurrency.length > 0 && SEPARATORS.has(beforeCurrency[beforeCurrency.length - 1])
    if (!separated) return null
    nameRaw = beforeCurrency
  } else {
    const separated = prefix.length > 0 && SEPARATORS.has(prefix[prefix.length - 1])
    if (!separated) return null
    nameRaw = prefix
  }
  const name = cleanMenuName(nameRaw)
  if (name.length === 0 || /^\d+$/.test(name)) return null
  return { name, priceRupees }
}

function isPriceOnlyLine(line: string): boolean {
  let text = line.trim()
  if (text.endsWith('/-')) text = text.slice(0, -2).trim()
  const lower = text.toLowerCase()
  for (const prefix of ['rs.', 'rs', 'pkr']) {
    if (lower.startsWith(prefix)) {
      text = text.slice(prefix.length).trim()
      break
    }
  }
  return text.length > 0 && /^[\d,]+(\.\d+)?$/.test(text)
}

/**
 * Parse a pasted menu list. One item per line: Name, 450 or Name 450.
 * Lines without a price keep price zero and low confidence for the owner
 * to fix. Price-only lines are dropped. Every row gets a unique id.
 */
export function parseBulkMenu(text: string, defaultCategory: string): ExtractedRow[] {
  if (typeof text !== 'string') return []
  const category = normalizeCategory(defaultCategory)
  const rows: ExtractedRow[] = []
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line || isPriceOnlyLine(line)) continue
    const parsed = splitTrailingPrice(line)
    if (parsed) {
      rows.push({
        id: newId(),
        category,
        name: parsed.name,
        priceRupees: parsed.priceRupees,
        confidence: 1,
        confirmed: false,
      })
    } else {
      const name = cleanMenuName(line)
      if (name.length === 0) continue
      rows.push({ id: newId(), category, name, priceRupees: 0, confidence: 0.4, confirmed: false })
    }
  }
  return rows
}
