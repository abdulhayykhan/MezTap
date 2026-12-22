import { useEffect, useState } from 'react'
import { useStore } from '../store/state'
import { Chip, EmptyState, GhostButton } from '../components/ui'
import { elapsedMinutes } from '../lib/ids'
import { orderLabel } from '../lib/billing'
import { browserPrint, printViaBluetooth } from '../services/printing'
import type { KitchenStatus, Order, Station } from '../types'
import { useLang } from '../lib/i18n'

type Translate = (english: string, romanUrdu: string) => string

function kitchenStatusLabel(status: string, t: Translate): string {
  if (status === 'preparing') return t('preparing', 'ban raha hai')
  if (status === 'ready') return t('ready', 'tayyar hai')
  if (status === 'served') return t('served', 'de diya gaya')
  if (status === 'cancelled') return t('cancelled', 'cancel ho gaya')
  return t('new', 'naya')
}

const NEXT: Record<string, { english: string; romanUrdu: string; status: KitchenStatus } | null> = {
  new: { english: 'Start preparing', romanUrdu: 'Banana shuru karo', status: 'preparing' },
  preparing: { english: 'Mark ready', romanUrdu: 'Tayyar hai', status: 'ready' },
  ready: { english: 'Served', romanUrdu: 'De diya', status: 'served' },
  served: null,
  cancelled: null,
}

export function kotLines(state: ReturnType<typeof useStore>['state'], order: Order, station: Station | 'all'): string[] {
  const tableName = state.tables.find((t) => t.id === order.tableId)?.name
  const lines = [
    state.outlet.name || 'MezTap',
    `KOT  Order ${order.number}  ${orderLabel(order, tableName)}`,
    new Date().toLocaleString('en-PK'),
    '--------------------------------',
  ]
  for (const line of order.lines) {
    if (!line.sentAt || line.kitchenStatus === 'cancelled') continue
    if (station !== 'all' && line.station !== station) continue
    const variantSuffix = line.variantName ? ' (' + line.variantName + ')' : ''
    lines.push(`${line.qty} x ${line.name}${variantSuffix}`)
    for (const modifier of line.modifiers) lines.push(`   + ${modifier.name}`)
    if (line.note) lines.push(`   Note: ${line.note}`)
  }
  if (order.note) lines.push(`Order note: ${order.note}`)
  lines.push('--------------------------------', 'Bill by MezTap')
  return lines
}

export default function Kitchen() {
  const { state, update } = useStore()
  const { t } = useLang()
  const [station, setStation] = useState<Station | 'all'>('all')
  const [printOrder, setPrintOrder] = useState<Order | null>(null)
  const [message, setMessage] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((prev) => prev + 1), 30000)
    return () => clearInterval(timer)
  }, [tick])

  const cards = state.orders
    .filter((o) => o.status === 'open' || o.status === 'billed')
    .map((order) => ({
      order,
      lines: order.lines.filter(
        (l) => l.sentAt && l.kitchenStatus !== 'served' && l.kitchenStatus !== 'cancelled' && (station === 'all' || l.station === station),
      ),
    }))
    .filter((card) => card.lines.length > 0)
    .sort((a, b) => a.order.createdAt.localeCompare(b.order.createdAt))

  function setStatus(orderId: string, status: KitchenStatus) {
    update(
      (draft) => {
        const order = draft.orders.find((o) => o.id === orderId)
        if (!order) return
        for (const line of order.lines) {
          if (line.sentAt && (station === 'all' || line.station === station) && line.kitchenStatus !== 'served' && line.kitchenStatus !== 'cancelled') {
            line.kitchenStatus = status
          }
        }
      },
      { entity: 'orders', entityId: orderId, op: 'upsert', payload: { id: orderId, kitchenStatus: status } },
    )
  }

  async function printKot(order: Order) {
    const lines = kotLines(state, order, station)
    if (state.outlet.printerMode === 'bluetooth') {
      try {
        await printViaBluetooth(lines, state.outlet.printerWidthMm)
        setMessage(t('KOT printed.', 'KOT print ho gaya.'))
        return
      } catch (error) {
        setMessage(error instanceof Error ? error.message : t('Bluetooth print failed. Use Print instead.', 'Bluetooth print nahi hua. Print wala button use karo.'))
      }
    }
    setPrintOrder(order)
    setTimeout(browserPrint, 50)
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-4 lg:pb-8">
      <div className="mb-4 flex gap-2">
        <Chip active={station === 'all'} onClick={() => setStation('all')}>{t('All stations', 'Sab stations')}</Chip>
        <Chip active={station === 'kitchen'} onClick={() => setStation('kitchen')}>{t('Kitchen', 'Kitchen')}</Chip>
        <Chip active={station === 'chai'} onClick={() => setStation('chai')}>{t('Chai counter', 'Chai counter')}</Chip>
      </div>
      {message ? <p className="mb-3 rounded-xl bg-white p-3 text-sm font-semibold">{message}</p> : null}
      {cards.length === 0 ? (
        <EmptyState title={t('Kitchen is clear', 'Kitchen khaali hai')} text={t('New orders sent from tables and counter will appear here.', 'Table aur counter se bheje gaye naye Order yahan nazar aayenge.')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ order, lines }) => {
            const minutes = elapsedMinutes(order.createdAt)
            const late = minutes >= 15
            const status = lines[0]?.kitchenStatus ?? 'new'
            const next = NEXT[status]
            const tableName = state.tables.find((t) => t.id === order.tableId)?.name
            return (
              <article key={order.id} className={`rounded-3xl p-4 shadow-sm ${late ? 'bg-chili text-white' : 'bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-3xl font-extrabold">{orderLabel(order, tableName)}</h3>
                  <span className={`money rounded-full px-3 py-1 text-sm font-extrabold ${late ? 'bg-white text-chili' : 'bg-cream text-deep'}`}>
                    {minutes} {t('min', 'min')}{late ? `, ${t('late', 'der ho gayi')}` : ''}
                  </span>
                </div>
                <p className={`text-sm font-semibold capitalize ${late ? 'text-white/90' : 'text-muted-brand'}`}>
                  {t('Order', 'Order')} {order.number}, {kitchenStatusLabel(status, t)}
                </p>
                <ul className="mt-3 space-y-2">
                  {lines.map((line) => (
                    <li key={line.id} className="text-lg font-bold leading-snug">
                      {line.qty} x {line.name}
                      {line.variantName ? <span className="font-semibold">, {line.variantName}</span> : null}
                      {line.modifiers.length ? <span className="block text-sm font-semibold opacity-80">{line.modifiers.map((m) => m.name).join(', ')}</span> : null}
                      {line.note ? <span className="block text-sm font-semibold opacity-80">{t('Note:', 'Note:')} {line.note}</span> : null}
                    </li>
                  ))}
                </ul>
                {order.note ? <p className="mt-2 text-sm font-semibold">{t('Order note:', 'Order ka note:')} {order.note}</p> : null}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {next ? (
                    <button
                      type="button"
                      className={`min-h-14 rounded-2xl font-bold ${status === 'preparing' ? 'bg-amber-brand text-ink' : 'bg-mez text-cream'}`}
                      onClick={() => setStatus(order.id, next.status)}
                    >
                      {t(next.english, next.romanUrdu)}
                    </button>
                  ) : null}
                  <GhostButton onClick={() => void printKot(order)}>{t('Print KOT', 'KOT print karo')}</GhostButton>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {printOrder ? (
        <pre className={`print-area ${state.outlet.printerWidthMm === 58 ? 'print-58' : 'print-80'}`}>
          {kotLines(state, printOrder, station).join('\n')}
        </pre>
      ) : null}
    </div>
  )
}
