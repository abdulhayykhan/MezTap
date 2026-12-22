/**
 * Printing paths:
 * 1. Web Bluetooth ESC/POS where the browser supports it.
 * 2. Browser print view sized 58mm or 80mm as the honest fallback.
 * Print failure never blocks billing. The bill is saved first.
 */

export function bluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

const encoder = new TextEncoder()

function isSeparatorLine(line: string): boolean {
  return line.length > 0 && [...line].every((char) => char === line[0]) && (line[0] === '-' || line[0] === '=')
}

/** Merge a price like "Rs 1,250" or "-Rs 100" into one wrap token. */
function wrapTokens(line: string): string[] {
  const words = line.split(/\s+/).filter(Boolean)
  const tokens: string[] = []
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i]
    const next = words[i + 1]
    if ((word === 'Rs' || word === '-Rs') && next && /^[\d,]+(\.\d+)?$/.test(next)) {
      tokens.push(`${word} ${next}`)
      i += 1
    } else {
      tokens.push(word)
    }
  }
  return tokens
}

/**
 * Wrap one receipt line to the printer width instead of clipping it.
 * Words wrap whole, continuation lines indent by two spaces, and a
 * trailing price stays together on the last line. A single word longer
 * than the width is hard split. Pure separator rules are trimmed to
 * the width rather than wrapping into a second rule.
 */
export function wrapReceiptLine(line: string, widthChars: number): string[] {
  const width = Math.max(8, Math.floor(widthChars) || 32)
  if (line.length <= width) return [line]
  if (isSeparatorLine(line.trim())) return [line.trim().slice(0, width)]
  const wrapped: string[] = []
  let current = ''
  const indent = '  '
  const pushCurrent = () => {
    if (current.length > 0) wrapped.push(current)
    current = indent
  }
  for (const token of wrapTokens(line)) {
    let remaining = token
    while (remaining.length > width - indent.length && current.trim().length === 0) {
      const room = width - current.length
      wrapped.push(current + remaining.slice(0, room))
      remaining = remaining.slice(room)
      current = indent
    }
    if (current.trim().length === 0) {
      current += remaining
    } else if (current.length + 1 + remaining.length <= width) {
      current += ` ${remaining}`
    } else {
      pushCurrent()
      current += remaining
    }
  }
  if (current.trim().length > 0) wrapped.push(current)
  return wrapped.length > 0 ? wrapped : ['']
}

export function wrapReceiptLines(lines: string[], widthChars: number): string[] {
  return lines.flatMap((line) => wrapReceiptLine(line, widthChars))
}

function escposText(lines: string[], widthChars: number): Uint8Array {
  const chunks: number[] = [0x1b, 0x40] // initialise
  for (const line of wrapReceiptLines(lines, widthChars)) {
    chunks.push(...encoder.encode(line), 0x0a)
  }
  chunks.push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x00) // feed and cut
  return new Uint8Array(chunks)
}

export function receiptBytes(lines: string[], widthMm: 58 | 80): Uint8Array {
  return escposText(lines, widthMm === 58 ? 32 : 48)
}

interface BluetoothLike {
  requestDevice(options: unknown): Promise<{
    gatt?: {
      connect(): Promise<{
        getPrimaryServices(): Promise<
          { getCharacteristics(): Promise<{ writeValue(data: BufferSource): Promise<void>; properties: { write?: boolean; writeWithoutResponse?: boolean } }[]> }[]
        >
      }>
    }
  }>
}

export async function printViaBluetooth(lines: string[], widthMm: 58 | 80): Promise<void> {
  if (!bluetoothSupported()) throw new Error('This browser cannot connect to a Bluetooth printer. Use Print instead.')
  const bluetooth = (navigator as unknown as { bluetooth: BluetoothLike }).bluetooth
  const device = await bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [0x18f0, 0xffe0, 0xff00] })
  if (!device.gatt) throw new Error('Printer connection failed. Use Print instead.')
  const server = await device.gatt.connect()
  const services = await server.getPrimaryServices()
  for (const service of services) {
    const characteristics = await service.getCharacteristics()
    const writable = characteristics.find((c) => c.properties.write || c.properties.writeWithoutResponse)
    if (writable) {
      const bytes = receiptBytes(lines, widthMm)
      const chunkSize = 180
      for (let i = 0; i < bytes.length; i += chunkSize) {
        await writable.writeValue(bytes.slice(i, i + chunkSize))
      }
      return
    }
  }
  throw new Error('Printer was found but cannot receive print data. Use Print instead.')
}

export function browserPrint(): void {
  window.print()
}

/**
 * Normalize a phone number for WhatsApp, or return null when it cannot
 * be a WhatsApp number. Pakistani mobiles are accepted as 0300 1234567,
 * +92 300 1234567, 0092 300 1234567, 923001234567, or bare 3001234567,
 * and all become 923001234567. An explicit international number with a
 * plus or 00 prefix is kept as dialled. Empty, short, landline, and
 * otherwise unusable input returns null.
 */
export function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const trimmed = phone.trim()
  if (!trimmed) return null
  const explicitInternational = trimmed.startsWith('+') || trimmed.startsWith('00')
  let digits = trimmed.replace(/\D/g, '')
  if (trimmed.startsWith('00')) digits = digits.slice(2)
  if (!digits) return null

  if (digits.startsWith('92')) {
    return /^923\d{9}$/.test(digits) ? digits : null
  }
  if (explicitInternational) {
    return digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0') ? digits : null
  }
  if (/^03\d{9}$/.test(digits)) return `92${digits.slice(1)}`
  if (/^3\d{9}$/.test(digits)) return `92${digits}`
  return null
}

/**
 * WhatsApp receipt link, or null when the phone cannot be normalized.
 * Callers must hide or disable the WhatsApp action on null instead of
 * linking to a broken wa.me address.
 */
export function whatsappReceiptLink(phone: string | null | undefined, text: string): string | null {
  const normalized = normalizeWhatsAppPhone(phone)
  if (!normalized) return null
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
}
