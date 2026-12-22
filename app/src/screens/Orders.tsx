import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { MenuItem, Order, OrderLine, OrderType } from '../types'
import { Chip, EmptyState, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs } from '../lib/money'
import { calculateBill, discountNeedsManagerPin, lineTotalPaisa, subtotalPaisa } from '../lib/billing'
import { newId, nowIso } from '../lib/ids'
import { openOrderForTable } from '../lib/orders'

export interface Nav {
  go: (view: string, orderId?: string) => void
}

function blankOrder(state: ReturnType<typeof useStore>['state'], type: OrderType, tableId: string | null, staffId: string): Order {
  return {
    id: newId(),
    number: state.nextOrderNumber,
    type,
    tableId,
    customerName: '',
    customerPhone: '',
    address: '',
    status: 'open',
    lines: [],
    discount: null,
    serviceChargeOn: state.outlet.serviceChargeEnabled,
    note: '',
    createdAt: nowIso(),
    createdBy: staffId,
    billedAt: null,
    voidReason: '',
    mergedFromTableIds: [],
    splitGroupId: null,
  }
}

export default function Orders({ nav, initialOrderId }: { nav: Nav; initialOrderId?: string }) {
  const { state, staff, update, audit } = useStore()
  const [type, setType] = useState<OrderType>('dine-in')
  const [tableId, setTableId] = useState<string | null>(state.tables[0]?.id ?? null)
  const [orderId, setOrderId] = useState<string | null>(initialOrderId ?? null)
  const [categoryId, setCategoryId] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [optionsItem, setOptionsItem] = useState<MenuItem | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  const [pinForDiscount, setPinForDiscount] = useState(false)
  const [pendingDiscount, setPendingDiscount] = useState<{ type: 'percent' | 'amount'; value: number } | null>(null)
  const [sentMessage, setSentMessage] = useState('')
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' })

  const order: Order | undefined = useMemo(() => {
    if (orderId) return state.orders.find((o) => o.id === orderId && o.status !== 'paid' && o.status !== 'void')
    if (type === 'dine-in' && tableId) return openOrderForTable(state, tableId)
    return undefined
  }, [state, orderId, type, tableId])

  const items = state.items.filter(
    (item) =>
      item.available &&
      (categoryId === 'all' || item.categoryId === categoryId) &&
      item.name.toLowerCase().includes(search.trim().toLowerCase()),
  )

  function ensureOrder(): string {
    if (order) return order.id
    const created = blankOrder(state, type, type === 'dine-in' ? tableId : null, staff?.id ?? 'system')
    created.customerName = customer.name
    created.customerPhone = customer.phone
    created.address = customer.address
    update(
      (draft) => {
        draft.orders = [created, ...draft.orders]
        draft.nextOrderNumber += 1
      },
      { entity: 'orders', entityId: created.id, op: 'append', payload: created },
    )
    setOrderId(created.id)
    return created.id
  }

  function addLine(item: MenuItem, variantName = '', variantDelta = 0, modifiers: OrderLine['modifiers'] = [], note = '') {
    const id = ensureOrder()
    const line: OrderLine = {
      id: newId(),
      itemId: item.id,
      name: item.name,
      variantName,
      unitPricePaisa: item.pricePaisa + variantDelta,
      qty: 1,
      modifiers,
      note,
      station: item.station,
      kitchenStatus: 'new',
      sentAt: null,
      round: 1,
    }
    update(
      (draft) => {
        const target = draft.orders.find((o) => o.id === id)
        if (!target) return
        const round = Math.max(1, ...target.lines.map((l) => l.round))
        line.round = target.lines.some((l) => l.sentAt) ? round + (target.lines.every((l) => l.sentAt) ? 1 : 0) : 1
        const existing = target.lines.find(
          (l) => !l.sentAt && l.itemId === item.id && l.variantName === variantName && JSON.stringify(l.modifiers) === JSON.stringify(modifiers) && l.note === note,
        )
        if (existing) existing.qty += 1
        else target.lines.push(line)
        target.status = 'open'
      },
      { entity: 'orders', entityId: id, op: 'upsert', payload: { id, addedLine: line } },
    )
    setSentMessage('')
  }

  function changeQty(lineId: string, delta: number) {
    if (!order) return
    update((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)
      const line = target?.lines.find((l) => l.id === lineId)
      if (!target || !line) return
      line.qty += delta
      if (line.qty <= 0) target.lines = target.lines.filter((l) => l.id !== lineId)
    })
  }

  function sendToKitchen() {
    if (!order) return
    const unsent = order.lines.filter((l) => !l.sentAt)
    if (unsent.length === 0) {
      setSentMessage('Everything is already sent to the kitchen.')
      return
    }
    update(
      (draft) => {
        const target = draft.orders.find((o) => o.id === order.id)
        if (!target) return
        for (const line of target.lines) {
          if (!line.sentAt) {
            line.sentAt = nowIso()
            line.kitchenStatus = 'new'
          }
        }
        target.status = 'open'
      },
      { entity: 'orders', entityId: order.id, op: 'upsert', payload: { id: order.id, sentAt: nowIso() } },
    )
    setSentMessage('Sent to kitchen.')
    setCartOpen(false)
  }

  function holdOrder() {
    if (!order) return
    update((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)
      if (target) target.status = target.status === 'held' ? 'open' : 'held'
    })
  }

  function applyDiscount(discount: { type: 'percent' | 'amount'; value: number }, byName: string) {
    if (!order) return
    update((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)
      if (target) target.discount = { ...discount, byStaffId: staff?.id ?? 'system', reason: `Approved by ${byName}` }
    })
    audit('discount', `Order ${order.number} discount ${discount.type} ${discount.value} approved by ${byName}`)
    setDiscountOpen(false)
    setPinForDiscount(false)
  }

  const subtotal = order ? subtotalPaisa(order.lines) : 0
  const totals = order
    ? calculateBill({
        lines: order.lines,
        discount: order.discount,
        serviceChargeBps: state.outlet.serviceChargeBps,
        serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
        taxBps: state.outlet.taxEnabled ? state.outlet.taxCashBps : 0,
      })
    : null
  const held = state.orders.filter((o) => o.status === 'held')

  const cart = (
    <div className="flex h-full flex-col">
      <h3 className="font-display text-lg font-extrabold text-deep">
        {order ? `Order ${order.number}` : 'New order'}
        {type === 'dine-in' && tableId ? `, ${state.tables.find((t) => t.id === tableId)?.name ?? ''}` : ''}
      </h3>
      {!order || order.lines.length === 0 ? (
        <p className="mt-3 text-sm text-muted-brand">Tap items to add them here.</p>
      ) : (
        <ul className="mt-3 flex-1 space-y-3 overflow-y-auto">
          {order.lines.map((line) => (
            <li key={line.id} className="rounded-2xl bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">
                    {line.name}
                    {line.variantName ? <span className="text-muted-brand">, {line.variantName}</span> : null}
                  </p>
                  {line.modifiers.length ? <p className="text-xs text-muted-brand">{line.modifiers.map((m) => m.name).join(', ')}</p> : null}
                  {line.note ? <p className="text-xs text-muted-brand">{line.note}</p> : null}
                  <p className="text-xs font-semibold text-mez">{line.sentAt ? `Sent, ${line.kitchenStatus}` : 'Not sent yet'}</p>
                </div>
                <p className="money text-[15px] font-bold">{formatRs(lineTotalPaisa(line))}</p>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button type="button" aria-label="Remove one" className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => changeQty(line.id, -1)}>-</button>
                <span className="money min-w-8 text-center font-bold">{line.qty}</span>
                <button type="button" aria-label="Add one" className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => changeQty(line.id, 1)}>+</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {totals && order && order.lines.length > 0 ? (
        <div className="mt-4 space-y-1 border-t border-deep/10 pt-3 text-sm">
          <p className="flex justify-between"><span>Subtotal</span><span className="money font-semibold">{formatRs(totals.subtotalPaisa)}</span></p>
          {totals.discountPaisa ? <p className="flex justify-between"><span>Discount</span><span className="money font-semibold">-{formatRs(totals.discountPaisa)}</span></p> : null}
          {totals.serviceChargePaisa ? <p className="flex justify-between"><span>Service charge</span><span className="money font-semibold">{formatRs(totals.serviceChargePaisa)}</span></p> : null}
          <p className="flex justify-between text-xs text-muted-brand"><span>Tax shown at bill by payment method</span><span className="money">{formatRs(totals.taxPaisa)}</span></p>
          <p className="flex justify-between text-base font-extrabold text-deep"><span>Total</span><span className="money">{formatRs(totals.totalPaisa)}</span></p>
        </div>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <GhostButton disabled={!order} onClick={holdOrder}>{order?.status === 'held' ? 'Recall order' : 'Hold order'}</GhostButton>
        <GhostButton disabled={!order || order.lines.length === 0} onClick={() => setDiscountOpen(true)}>Discount</GhostButton>
      </div>
      <PrimaryButton className="mt-2 w-full" disabled={!order || order.lines.length === 0} onClick={sendToKitchen}>
        Send to Kitchen
      </PrimaryButton>
      <GhostButton className="mt-2 w-full" disabled={!order || order.lines.length === 0} onClick={() => order && nav.go('bill', order.id)}>
        Open bill
      </GhostButton>
      {sentMessage ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{sentMessage}</p> : null}
    </div>
  )

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 pb-32 pt-4 lg:grid-cols-[1fr_380px] lg:pb-8">
      <section>
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Order type">
          {(['dine-in', 'takeaway', 'delivery', 'phone'] as OrderType[]).map((t) => (
            <Chip
              key={t}
              active={type === t}
              onClick={() => {
                setType(t)
                setOrderId(null)
              }}
            >
              {t === 'dine-in' ? 'Dine-in' : t === 'phone' ? 'Phone / WhatsApp' : t[0].toUpperCase() + t.slice(1)}
            </Chip>
          ))}
        </div>

        {type === 'dine-in' ? (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Table">
            {state.tables.map((table) => (
              <Chip
                key={table.id}
                active={tableId === table.id}
                onClick={() => {
                  setTableId(table.id)
                  setOrderId(null)
                }}
              >
                {table.name}
                {openOrderForTable(state, table.id) ? ' *' : ''}
              </Chip>
            ))}
          </div>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <Field label="Customer name"><input className={inputClass} value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputClass} inputMode="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} /></Field>
            {type === 'delivery' ? (
              <Field label="Address"><input className={inputClass} value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} /></Field>
            ) : null}
          </div>
        )}

        {held.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Held:</span>
            {held.map((o) => (
              <Chip key={o.id} onClick={() => { setOrderId(o.id); setType(o.type); setTableId(o.tableId) }}>
                Order {o.number}, {formatRs(subtotalPaisa(o.lines))}
              </Chip>
            ))}
          </div>
        ) : null}

        <div className="mt-4 flex gap-2">
          <input className={inputClass} placeholder="Search items" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search items" />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Categories">
          <Chip active={categoryId === 'all'} onClick={() => setCategoryId('all')}>All</Chip>
          {state.categories.map((category) => (
            <Chip key={category.id} active={categoryId === category.id} onClick={() => setCategoryId(category.id)}>{category.name}</Chip>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="mt-6">
            <EmptyState title="No items here" text="Add items in Menu, or clear the search." action={<GhostButton onClick={() => nav.go('menu')}>Open Menu</GhostButton>} />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="min-h-24 rounded-3xl bg-white p-4 text-left shadow-sm transition active:scale-[0.99]"
                onClick={() => (item.variants.length || item.modifiers.length ? setOptionsItem(item) : addLine(item))}
              >
                {item.isDeal ? <span className="mb-1 inline-block rounded-full bg-amber-brand px-2 py-0.5 text-xs font-extrabold text-ink">Deal</span> : null}
                <span className="block text-base font-bold leading-snug">{item.name}</span>
                {item.dealNote ? <span className="mt-0.5 block text-xs text-muted-brand">{item.dealNote}</span> : null}
                <span className="money mt-2 block text-[15px] font-extrabold text-mez">{formatRs(item.pricePaisa)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <aside className="sticky top-24 hidden h-fit rounded-3xl bg-white/70 p-4 lg:block">{cart}</aside>

      <div className="fixed inset-x-0 bottom-20 z-30 px-4 lg:hidden">
        <button type="button" className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-deep px-5 font-bold text-cream shadow-lg" onClick={() => setCartOpen(true)}>
          <span>{order ? `${order.lines.reduce((s, l) => s + l.qty, 0)} items` : 'No items yet'}</span>
          <span className="money">{formatRs(subtotal)}</span>
          <span>View order</span>
        </button>
      </div>

      {cartOpen ? (
        <Sheet title="Order" onClose={() => setCartOpen(false)}>
          {cart}
        </Sheet>
      ) : null}

      {optionsItem ? (
        <OptionsSheet
          item={optionsItem}
          onClose={() => setOptionsItem(null)}
          onAdd={(variantName, variantDelta, modifiers, note) => {
            addLine(optionsItem, variantName, variantDelta, modifiers, note)
            setOptionsItem(null)
          }}
        />
      ) : null}

      {discountOpen ? (
        <DiscountSheet
          subtotal={subtotal}
          onClose={() => setDiscountOpen(false)}
          onSubmit={(discount) => {
            if (discountNeedsManagerPin({ ...discount, byStaffId: '', reason: '' }, subtotal, state.outlet.discountLimitBps)) {
              setPendingDiscount(discount)
              setDiscountOpen(false)
              setPinForDiscount(true)
            } else {
              applyDiscount(discount, staff?.name ?? 'counter')
            }
          }}
        />
      ) : null}

      {pinForDiscount && pendingDiscount ? (
        <ManagerPinSheet
          title="Discount approval"
          onClose={() => setPinForDiscount(false)}
          onOk={(name) => applyDiscount(pendingDiscount, name)}
        />
      ) : null}
    </div>
  )
}

function OptionsSheet(props: {
  item: MenuItem
  onClose: () => void
  onAdd: (variantName: string, variantDelta: number, modifiers: OrderLine['modifiers'], note: string) => void
}) {
  const [variantId, setVariantId] = useState(props.item.variants[0]?.id ?? '')
  const [modifierIds, setModifierIds] = useState<string[]>([])
  const [note, setNote] = useState('')
  const variant = props.item.variants.find((v) => v.id === variantId)
  const modifiers = props.item.modifiers.filter((m) => modifierIds.includes(m.id))
  const total = props.item.pricePaisa + (variant?.priceDeltaPaisa ?? 0) + modifiers.reduce((s, m) => s + m.priceDeltaPaisa, 0)

  return (
    <Sheet title={props.item.name} onClose={props.onClose}>
      {props.item.variants.length ? (
        <div className="mb-4">
          <p className="mb-2 text-sm font-bold">Size</p>
          <div className="flex flex-wrap gap-2">
            {props.item.variants.map((v) => (
              <Chip key={v.id} active={variantId === v.id} onClick={() => setVariantId(v.id)}>
                {v.name}{v.priceDeltaPaisa ? ` +${formatRs(v.priceDeltaPaisa)}` : ''}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
      {props.item.modifiers.length ? (
        <div className="mb-4">
          <p className="mb-2 text-sm font-bold">Options</p>
          <div className="flex flex-wrap gap-2">
            {props.item.modifiers.map((m) => (
              <Chip
                key={m.id}
                active={modifierIds.includes(m.id)}
                onClick={() => setModifierIds((ids) => (ids.includes(m.id) ? ids.filter((id) => id !== m.id) : [...ids, m.id]))}
              >
                {m.name}{m.priceDeltaPaisa ? ` +${formatRs(m.priceDeltaPaisa)}` : ''}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
      <Field label="Note for kitchen">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example, kam mirch" />
      </Field>
      <PrimaryButton
        className="mt-4 w-full"
        onClick={() =>
          props.onAdd(
            variant?.name ?? '',
            variant?.priceDeltaPaisa ?? 0,
            modifiers.map((m) => ({ name: m.name, priceDeltaPaisa: m.priceDeltaPaisa })),
            note.trim(),
          )
        }
      >
        Add, {formatRs(total)}
      </PrimaryButton>
    </Sheet>
  )
}

function DiscountSheet(props: { subtotal: number; onClose: () => void; onSubmit: (d: { type: 'percent' | 'amount'; value: number }) => void }) {
  const [type, setType] = useState<'percent' | 'amount'>('percent')
  const [value, setValue] = useState('')
  const numeric = Number(value) || 0
  return (
    <Sheet title="Discount" onClose={props.onClose}>
      <div className="mb-3 flex gap-2">
        <Chip active={type === 'percent'} onClick={() => setType('percent')}>Percent</Chip>
        <Chip active={type === 'amount'} onClick={() => setType('amount')}>Amount Rs</Chip>
      </div>
      <Field label={type === 'percent' ? 'Discount percent' : 'Discount amount in Rs'} hint={`Subtotal ${formatRs(props.subtotal)}. Above the counter limit, a manager PIN is asked.`}>
        <input className={inputClass} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={numeric <= 0}
        onClick={() => props.onSubmit({ type, value: type === 'amount' ? Math.round(numeric * 100) : numeric })}
      >
        Apply discount
      </PrimaryButton>
    </Sheet>
  )
}
