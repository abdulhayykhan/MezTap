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
  private endpoint: string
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

/** Parse a pasted menu list. One item per line: Name, 450 or Name 450. */
export function parseBulkMenu(text: string, defaultCategory: string): ExtractedRow[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const match = line.match(/^(.*?)[,\s]+(?:rs\.?\s*)?(\d+(?:\.\d+)?)\s*$/i)
      if (match) {
        return {
          id: `bulk-${index}`,
          category: defaultCategory,
          name: match[1].replace(/,$/, '').trim(),
          priceRupees: Math.round(Number(match[2])),
          confidence: 1,
          confirmed: false,
        }
      }
      return { id: `bulk-${index}`, category: defaultCategory, name: line, priceRupees: 0, confidence: 0.4, confirmed: false }
    })
    .filter((row) => row.name.length > 0)
}
