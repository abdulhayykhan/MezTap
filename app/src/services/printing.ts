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

function escposText(lines: string[], widthChars: number): Uint8Array {
  const chunks: number[] = [0x1b, 0x40] // initialise
  for (const line of lines) {
    const clipped = line.slice(0, widthChars)
    chunks.push(...encoder.encode(clipped), 0x0a)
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

export function whatsappReceiptLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.startsWith('0') ? `92${digits.slice(1)}` : digits
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
}
