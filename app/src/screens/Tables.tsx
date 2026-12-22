import { useEffect, useState } from 'react'
import { useStore } from '../store/state'
import { Chip, EmptyState, GhostButton, PrimaryButton, Sheet } from '../components/ui'
import { formatRs } from '../lib/money'
import { elapsedMinutes } from '../lib/ids'
import { DAY_CLOSED_MESSAGE, isDayClosed, openOrderForTable, tableRunningTotal, tableState } from '../lib/orders'
import { newId, nowIso } from '../lib/ids'
import type { Nav } from './Orders'
import { useLang } from '../lib/i18n'

type Translate = (english: string, romanUrdu: string) => string

function kitchenStatusLabel(status: string, t: Translate): string {
  if (status === 'preparing') return t('preparing', 'ban raha hai')
  if (status === 'ready') return t('ready', 'tayyar hai')
  if (status === 'served') return t('served', 'de diya gaya')
  if (status === 'cancelled') return t('cancelled', 'cancel ho gaya')
  return t('new', 'naya')
}

function tableStatusLabel(status: string, t: Translate): string {
  if (status === 'occupied') return t('occupied', 'bhara hua')
  if (status === 'bill-requested') return t('bill requested', 'bill manga hai')
  if (status === 'reserved') return t('reserved', 'reserve hai')
  return t('free', 'khaali')
}

const STATE_STYLE: Record<string, string> = {
  free: 'bg-white text-ink',
  occupied: 'bg-mez text-cream',
  'bill-requested': 'bg-amber-brand text-ink',
  reserved: 'bg-deep text-cream',
}

export default function Tables({ nav }: Readonly<{ nav: Nav }>) {
  const { state, staff, update } = useStore()
  const role = staff?.role ?? 'waiter'
  const canBill = role === 'owner' || role === 'manager' || role === 'counter'
  const canManageTables = canBill
  const { t } = useLang()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((prev) => prev + 1), 60000)
    return () => clearInterval(timer)
  }, [])
  void tick

  const dayClosed = isDayClosed(state)
  const dayClosedMessage = t(DAY_CLOSED_MESSAGE.english, DAY_CLOSED_MESSAGE.romanUrdu)
  const selected = state.tables.find((t) => t.id === selectedId)
  const selectedOrder = selected ? openOrderForTable(state, selected.id) : undefined
  const freeTables = state.tables.filter((t) => tableState(state, t) === 'free')

  function requestBill(tableId: string) {
    update((draft) => {
      const table = draft.tables.find((t) => t.id === tableId)
      if (table) table.billRequested = true
    })
  }

  function moveTable(fromTableId: string, toTableId: string) {
    const order = openOrderForTable(state, fromTableId)
    const targetTable = state.tables.find((tb) => tb.id === toTableId)
    if (!order || !targetTable || targetTable.reserved || targetTable.billRequested || openOrderForTable(state, toTableId)) return
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'table-move',
      detail: `Order ${order.number} moved to ${targetTable.name}`,
      reason: '',
    }
    update(
      (draft) => {
        const target = draft.orders.find((o) => o.id === order.id)
        if (target) target.tableId = toTableId
        const from = draft.tables.find((tb) => tb.id === fromTableId)
        if (from) from.billRequested = false
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'orders', entityId: order.id, op: 'upsert', payload: { id: order.id, tableId: toTableId } },
    )
    setSelectedId(toTableId)
  }

  function mergeInto(targetTableId: string) {
    if (!selectedOrder || !selected) return
    const targetOrder = openOrderForTable(state, targetTableId)
    if (!targetOrder) {
      moveTable(selected.id, targetTableId)
      return
    }
    if (targetOrder.status === 'billed' || selectedOrder.status === 'billed') return
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'table-merge',
      detail: `Order ${selectedOrder.number} merged into order ${targetOrder.number}`,
      reason: '',
    }
    update(
      (draft) => {
        const source = draft.orders.find((o) => o.id === selectedOrder.id)
        const target = draft.orders.find((o) => o.id === targetOrder.id)
        if (!source || !target) return
        target.lines = [...target.lines, ...source.lines]
        target.mergedFromTableIds = [...target.mergedFromTableIds, selected.id]
        source.lines = []
        source.status = 'void'
        source.voidedAt = nowIso()
        source.voidReason = `Merged into order ${target.number}`
        const table = draft.tables.find((tb) => tb.id === selected.id)
        if (table) table.billRequested = false
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'orders', entityId: targetOrder.id, op: 'upsert', payload: { id: targetOrder.id, mergedFrom: selectedOrder.id } },
    )
    setSelectedId(targetTableId)
  }

  function toggleReserved(tableId: string) {
    update((draft) => {
      const table = draft.tables.find((tb) => tb.id === tableId)
      if (table) table.reserved = !table.reserved
    })
  }

  if (state.tables.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <EmptyState title={t('No tables yet', 'Abhi koi Table nahi')} text={t('Ask the manager to add tables in Settings.', 'Manager se kaho Settings mein Table add karein.')} action={role === 'owner' || role === 'manager' ? <GhostButton onClick={() => nav.go('settings')}>{t('Open Settings', 'Settings kholo')}</GhostButton> : undefined} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-4 lg:pb-8">
      {dayClosed ? (
        <p className="mb-3 rounded-xl bg-chili/10 p-3 text-sm font-bold text-chili" role="alert">{dayClosedMessage}</p>
      ) : null}
      <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted-brand" aria-label={t('Table colours', 'Table ke rang')}>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full border border-deep/30 bg-white align-middle" />{t('Free', 'Khaali')}</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-mez align-middle" />{t('Occupied', 'Bhara hua')}</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-amber-brand align-middle" />{t('Bill requested', 'Bill manga hai')}</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-deep align-middle" />{t('Reserved', 'Reserve hai')}</span>
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {state.tables.map((table) => {
          const status = tableState(state, table)
          const order = openOrderForTable(state, table.id)
          return (
            <button
              key={table.id}
              type="button"
              onClick={() => setSelectedId(table.id)}
              className={`min-h-28 rounded-3xl p-3 text-left shadow-sm ${STATE_STYLE[status]}`}
            >
              <span className="font-display text-2xl font-extrabold">{table.name}</span>
              <span className="mt-1 block text-xs font-semibold capitalize">{tableStatusLabel(status, t)}</span>
              {order ? (
                <>
                  <span className="money mt-1 block text-[15px] font-bold">{formatRs(tableRunningTotal(state, table.id))}</span>
                  <span className="block text-xs">{elapsedMinutes(order.createdAt)} {t('min', 'min')}</span>
                </>
              ) : null}
            </button>
          )
        })}
      </div>

      {selected ? (
        <Sheet title={`${t('Table', 'Table')} ${selected.name}`} onClose={() => setSelectedId(null)}>
          {selectedOrder ? (
            <>
              <p className="text-sm text-muted-brand">
                {t('Order', 'Order')} {selectedOrder.number}, {elapsedMinutes(selectedOrder.createdAt)} {t('minutes', 'minute')}, {t('running total', 'ab tak ka total')}{' '}
                <span className="money font-bold text-ink">{formatRs(tableRunningTotal(state, selected.id))}</span>
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {selectedOrder.lines.map((line) => (
                  <li key={line.id} className="flex justify-between gap-2">
                    <span>{line.qty} x {line.name}{line.variantName ? `, ${line.variantName}` : ''}</span>
                    <span className="font-semibold">{line.sentAt ? kitchenStatusLabel(line.kitchenStatus, t) : t('not sent', 'nahi bheja')}</span>
                  </li>
                ))}
              </ul>
              {selected.billRequested || selectedOrder.status === 'billed' ? (
                <p className="mt-3 rounded-xl bg-amber-brand/25 p-3 text-sm font-bold">
                  {t('Bill was requested for this table. New items cannot be added until the bill is paid.', 'Is Table ka Bill manga gaya hai. Jab tak Bill ada na ho, naye item nahi add ho sakte.')}
                </p>
              ) : null}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <PrimaryButton
                  disabled={dayClosed || selected.billRequested || selectedOrder.status === 'billed'}
                  onClick={() => nav.go('orders', selectedOrder.id, selected.id)}
                >
                  {t('Add round', 'Naya round add karo')}
                </PrimaryButton>
                <GhostButton onClick={() => requestBill(selected.id)}>{t('Request bill', 'Bill mango')}</GhostButton>
                {canBill ? <GhostButton onClick={() => nav.go('bill', selectedOrder.id)}>{t('Open bill', 'Bill kholo')}</GhostButton> : null}
                {canManageTables ? (
                  <GhostButton onClick={() => toggleReserved(selected.id)}>
                    {selected.reserved ? t('Remove reserve', 'Reserve khatam karo') : t('Reserve', 'Reserve karo')}
                  </GhostButton>
                ) : null}
              </div>
              {canManageTables && freeTables.length && selectedOrder.status !== 'billed' ? (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-bold">{t('Move to a free table', 'Khaali Table par le jao')}</p>
                  <div className="flex flex-wrap gap-2">
                    {freeTables.map((t) => (
                      <Chip key={t.id} onClick={() => moveTable(selected.id, t.id)}>{t.name}</Chip>
                    ))}
                  </div>
                </div>
              ) : null}
              {canManageTables && selectedOrder.status !== 'billed' ? (
              <div className="mt-4">
                <p className="mb-2 text-sm font-bold">{t('Merge into another table', 'Doosri Table ke sath mila do')}</p>
                <div className="flex flex-wrap gap-2">
                  {state.tables.filter((tb) => tb.id !== selected.id && openOrderForTable(state, tb.id)?.status !== 'billed' && openOrderForTable(state, tb.id)).map((t) => (
                    <Chip key={t.id} onClick={() => mergeInto(t.id)}>{t.name}</Chip>
                  ))}
                </div>
              </div>
              ) : null}
            </>
          ) : (
            <>
              {selected.reserved ? (
                <>
                  <p className="rounded-xl bg-deep p-3 text-sm font-bold text-cream">
                    {t('This table is reserved. A new order cannot start here until the reserve is removed.', 'Yeh Table reserve hai. Jab tak reserve khatam na ho, yahan naya Order shuru nahi ho sakta.')}
                  </p>
                  <GhostButton className="mt-4 w-full" onClick={() => toggleReserved(selected.id)}>
                    {t('Remove reserve, guests are here', 'Reserve khatam karo, mehman aa gaye hain')}
                  </GhostButton>
                </>
              ) : selected.billRequested ? (
                <p className="rounded-xl bg-amber-brand/25 p-3 text-sm font-bold">
                  {t('Bill was requested for this table. A new order cannot start here yet.', 'Is Table ka Bill manga gaya hai. Yahan abhi naya Order shuru nahi ho sakta.')}
                </p>
              ) : (
                <>
                  <p className="text-sm text-muted-brand">{t('This table is free.', 'Table khaali hai.')}</p>
                  <PrimaryButton className="mt-4 w-full" disabled={dayClosed} onClick={() => nav.go('orders', undefined, selected.id)}>{t('Start order', 'Order shuru karo')}</PrimaryButton>
                  <GhostButton className="mt-2 w-full" onClick={() => toggleReserved(selected.id)}>
                    {t('Reserve table', 'Table reserve karo')}
                  </GhostButton>
                </>
              )}
            </>
          )}
        </Sheet>
      ) : null}
    </div>
  )
}
