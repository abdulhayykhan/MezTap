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
    const data = (await response.json()) as { category?: string; name?: string; priceRupees?: number; confidence?: number }[]
    if (!Array.isArray(data)) throw new Error('Menu photo reading returned an unexpected result.')
    return data
      .filter((row) => row.name)
      .map((row, index) => ({
        id: `extracted-${index}`,
        category: row.category?.trim() || 'Menu',
        name: String(row.name).trim(),
        priceRupees: Math.max(0, Math.round(Number(row.priceRupees) || 0)),
        confidence: typeof row.confidence === 'number' ? row.confidence : 0.5,
        confirmed: false,
      }))
  }
}

export function createExtractionProvider(): ExtractionProvider {
  const endpoint = import.meta.env.VITE_EXTRACTION_ENDPOINT as string | undefined
  return endpoint ? new HttpVisionProvider(endpoint) : new ManualOnlyProvider()
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9'
}

function isSeparator(char: string): boolean {
  return char === ',' || char === ' ' || char === '\t' || char === '\r' || char === '\f' || char === '\v'
}

function stripTrailingSeparators(value: string): string {
  let end = value.length
  while (end > 0 && isSeparator(value[end - 1])) end -= 1
  return value.slice(0, end)
}

/**
 * Split a trailing price off a menu line without a backtracking regex.
 * Accepts forms like "Zinger Burger, 450", "Chai 100", "Burger Rs 450"
 * and "Burger Rs. 450.50". Returns null when there is no trailing price.
 */
function splitTrailingPrice(line: string): { name: string; priceRupees: number } | null {
  let numberStart = line.length
  while (numberStart > 0 && isDigit(line[numberStart - 1])) numberStart -= 1
  if (numberStart === line.length) return null
  if (numberStart > 1 && line[numberStart - 1] === '.' && isDigit(line[numberStart - 2])) {
    let integerStart = numberStart - 1
    while (integerStart > 0 && isDigit(line[integerStart - 1])) integerStart -= 1
    numberStart = integerStart
  } else if (numberStart > 0 && line[numberStart - 1] === '.') {
    return null
  }
  if (numberStart === 0) return null

  const prefix = line.slice(0, numberStart)
  const core = stripTrailingSeparators(prefix)
  const hadSeparator = core.length < prefix.length
  const lowerCore = core.toLowerCase()
  let currencyLength = 0
  if (lowerCore.endsWith('rs.')) currencyLength = 3
  else if (lowerCore.endsWith('rs')) currencyLength = 2
  if (currencyLength > 0) {
    const beforeCurrency = core.slice(0, core.length - currencyLength)
    if (beforeCurrency.length > 0 && isSeparator(beforeCurrency[beforeCurrency.length - 1])) {
      return { name: stripTrailingSeparators(beforeCurrency), priceRupees: Math.round(Number(line.slice(numberStart))) }
    }
    if (!hadSeparator) return null
  } else if (!hadSeparator) {
    return null
  }
  return { name: core, priceRupees: Math.round(Number(line.slice(numberStart))) }
}

/** Parse a pasted menu list. One item per line: Name, 450 or Name 450. */
export function parseBulkMenu(text: string, defaultCategory: string): ExtractedRow[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parsed = splitTrailingPrice(line)
      if (parsed) {
        return {
          id: `bulk-${index}`,
          category: defaultCategory,
          name: parsed.name,
          priceRupees: parsed.priceRupees,
          confidence: 1,
          confirmed: false,
        }
      }
      return { id: `bulk-${index}`, category: defaultCategory, name: line, priceRupees: 0, confidence: 0.4, confirmed: false }
    })
    .filter((row) => row.name.length > 0)
}
