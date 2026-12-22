import { useEffect, useState } from 'react'
import { useStore } from '../store/state'
import { Chip, EmptyState, GhostButton, PrimaryButton, Sheet } from '../components/ui'
import { formatRs } from '../lib/money'
import { elapsedMinutes } from '../lib/ids'
import { openOrderForTable, tableRunningTotal, tableState } from '../lib/orders'
import type { Nav } from './Orders'

const STATE_STYLE: Record<string, string> = {
  free: 'bg-white text-ink',
  occupied: 'bg-mez text-cream',
  'bill-requested': 'bg-amber-brand text-ink',
  reserved: 'bg-deep text-cream',
}

export default function Tables({ nav }: { nav: Nav }) {
  const { state, update, audit } = useStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60000)
    return () => clearInterval(timer)
  }, [])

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
    if (!order) return
    update((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)
      if (target) target.tableId = toTableId
      const from = draft.tables.find((t) => t.id === fromTableId)
      if (from) from.billRequested = false
    })
    audit('table-move', `Order ${order.number} moved to ${state.tables.find((t) => t.id === toTableId)?.name}`)
    setSelectedId(toTableId)
  }

  function mergeInto(targetTableId: string) {
    if (!selectedOrder || !selected) return
    const targetOrder = openOrderForTable(state, targetTableId)
    if (!targetOrder) {
      moveTable(selected.id, targetTableId)
      return
    }
    update((draft) => {
      const source = draft.orders.find((o) => o.id === selectedOrder.id)
      const target = draft.orders.find((o) => o.id === targetOrder.id)
      if (!source || !target) return
      target.lines = [...target.lines, ...source.lines]
      target.mergedFromTableIds = [...target.mergedFromTableIds, selected.id]
      source.lines = []
      source.status = 'void'
      source.voidReason = `Merged into order ${target.number}`
      const table = draft.tables.find((t) => t.id === selected.id)
      if (table) table.billRequested = false
    })
    audit('table-merge', `Order ${selectedOrder.number} merged into order ${targetOrder.number}`)
    setSelectedId(targetTableId)
  }

  if (state.tables.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <EmptyState title="No tables yet" text="Add tables in Settings, or finish setup again from the Menu screen." action={<GhostButton onClick={() => nav.go('settings')}>Open Settings</GhostButton>} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-4 lg:pb-8">
      <div className="mb-4 flex flex-wrap gap-3 text-sm font-semibold">
        <span className="rounded-full bg-white px-3 py-1">Free</span>
        <span className="rounded-full bg-mez px-3 py-1 text-cream">Occupied</span>
        <span className="rounded-full bg-amber-brand px-3 py-1">Bill requested</span>
        <span className="rounded-full bg-deep px-3 py-1 text-cream">Reserved</span>
      </div>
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
              <span className="mt-1 block text-xs font-semibold capitalize">{status.replace('-', ' ')}</span>
              {order ? (
                <>
                  <span className="money mt-1 block text-[15px] font-bold">{formatRs(tableRunningTotal(state, table.id))}</span>
                  <span className="block text-xs">{elapsedMinutes(order.createdAt)} min</span>
                </>
              ) : null}
            </button>
          )
        })}
      </div>

      {selected ? (
        <Sheet title={`Table ${selected.name}`} onClose={() => setSelectedId(null)}>
          {selectedOrder ? (
            <>
              <p className="text-sm text-muted-brand">
                Order {selectedOrder.number}, {elapsedMinutes(selectedOrder.createdAt)} minutes, running total{' '}
                <span className="money font-bold text-ink">{formatRs(tableRunningTotal(state, selected.id))}</span>
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {selectedOrder.lines.map((line) => (
                  <li key={line.id} className="flex justify-between gap-2">
                    <span>{line.qty} x {line.name}{line.variantName ? `, ${line.variantName}` : ''}</span>
                    <span className="font-semibold">{line.sentAt ? line.kitchenStatus : 'not sent'}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <PrimaryButton onClick={() => nav.go('orders', selectedOrder.id)}>Add round</PrimaryButton>
                <GhostButton onClick={() => requestBill(selected.id)}>Request bill</GhostButton>
                <GhostButton onClick={() => nav.go('bill', selectedOrder.id)}>Open bill</GhostButton>
                <GhostButton
                  onClick={() =>
                    update((draft) => {
                      const table = draft.tables.find((t) => t.id === selected.id)
                      if (table) table.reserved = !table.reserved
                    })
                  }
                >
                  {selected.reserved ? 'Remove reserve' : 'Reserve'}
                </GhostButton>
              </div>
              {freeTables.length ? (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-bold">Move to a free table</p>
                  <div className="flex flex-wrap gap-2">
                    {freeTables.map((t) => (
                      <Chip key={t.id} onClick={() => moveTable(selected.id, t.id)}>{t.name}</Chip>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="mt-4">
                <p className="mb-2 text-sm font-bold">Merge into another table</p>
                <div className="flex flex-wrap gap-2">
                  {state.tables.filter((t) => t.id !== selected.id && openOrderForTable(state, t.id)).map((t) => (
                    <Chip key={t.id} onClick={() => mergeInto(t.id)}>{t.name}</Chip>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-brand">This table is free.</p>
              <PrimaryButton className="mt-4 w-full" onClick={() => nav.go('orders')}>Start order</PrimaryButton>
              <GhostButton
                className="mt-2 w-full"
                onClick={() =>
                  update((draft) => {
                    const table = draft.tables.find((t) => t.id === selected.id)
                    if (table) table.reserved = !table.reserved
                  })
                }
              >
                {selected.reserved ? 'Remove reserve' : 'Reserve table'}
              </GhostButton>
            </>
          )}
        </Sheet>
      ) : null}
    </div>
  )
}
