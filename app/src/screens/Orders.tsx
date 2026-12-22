import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store/state'
import type { CafeTable, Category, MenuItem, Order, OrderLine, OrderType } from '../types'
import { Chip, EmptyState, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs } from '../lib/money'
import { calculateBill, discountNeedsManagerPin, lineTotalPaisa, subtotalPaisa, type BillTotals } from '../lib/billing'
import { newId, nowIso } from '../lib/ids'
import { openOrderForTable } from '../lib/orders'
import { useLang } from '../lib/i18n'

export interface Nav {
  go: (view: string, orderId?: string) => void
}

type StoreState = ReturnType<typeof useStore>['state']

interface CustomerDraft {
  name: string
  phone: string
  address: string
}

type DiscountInput = { type: 'percent' | 'amount'; value: number }

function blankOrder(state: StoreState, type: OrderType, tableId: string | null, staffId: string): Order {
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

function findCurrentOrder(state: StoreState, orderId: string | null, type: OrderType, tableId: string | null): Order | undefined {
  if (orderId) return state.orders.find((o) => o.id === orderId && o.status !== 'paid' && o.status !== 'void')
  if (type === 'dine-in' && tableId) return openOrderForTable(state, tableId)
  return undefined
}

function filterMenuItems(items: MenuItem[], categoryId: string, search: string): MenuItem[] {
  return items.filter(
    (item) =>
      item.available &&
      (categoryId === 'all' || item.categoryId === categoryId) &&
      item.name.toLowerCase().includes(search.trim().toLowerCase()),
  )
}

function nextRound(lines: OrderLine[]): number {
  if (!lines.some((l) => l.sentAt)) return 1
  const round = Math.max(1, ...lines.map((l) => l.round))
  return lines.every((l) => l.sentAt) ? round + 1 : round
}

function applyAddLine(
  target: Order,
  line: OrderLine,
  itemId: string,
  variantName: string,
  modifiers: OrderLine['modifiers'],
  note: string,
) {
  line.round = nextRound(target.lines)
  const existing = target.lines.find(
    (l) => !l.sentAt && l.itemId === itemId && l.variantName === variantName && JSON.stringify(l.modifiers) === JSON.stringify(modifiers) && l.note === note,
  )
  if (existing) existing.qty += 1
  else target.lines.push(line)
  target.status = 'open'
}

function applyQtyChange(orders: Order[], orderId: string, lineId: string, delta: number) {
  const target = orders.find((o) => o.id === orderId)
  const line = target?.lines.find((l) => l.id === lineId)
  if (!target || !line) return
  line.qty += delta
  if (line.qty <= 0) target.lines = target.lines.filter((l) => l.id !== lineId)
}

function markLinesSent(orders: Order[], orderId: string) {
  const target = orders.find((o) => o.id === orderId)
  if (!target) return
  for (const line of target.lines) {
    if (!line.sentAt) {
      line.sentAt = nowIso()
      line.kitchenStatus = 'new'
    }
  }
  target.status = 'open'
}

function toggleHeldStatus(orders: Order[], orderId: string) {
  const target = orders.find((o) => o.id === orderId)
  if (target) target.status = target.status === 'held' ? 'open' : 'held'
}

function applyOrderDiscount(orders: Order[], orderId: string, discount: DiscountInput, staffId: string, byName: string) {
  const target = orders.find((o) => o.id === orderId)
  if (target) target.discount = { ...discount, byStaffId: staffId, reason: `Approved by ${byName}` }
}

function billTotalsFor(order: Order | undefined, outlet: StoreState['outlet']): BillTotals | null {
  if (!order) return null
  return calculateBill({
    lines: order.lines,
    discount: order.discount,
    serviceChargeBps: outlet.serviceChargeBps,
    serviceChargeOn: order.serviceChargeOn && outlet.serviceChargeEnabled,
    taxBps: outlet.taxEnabled ? outlet.taxCashBps : 0,
  })
}

type Translate = (english: string, romanUrdu: string) => string

function kitchenStatusLabel(status: string, t: Translate): string {
  if (status === 'preparing') return t('preparing', 'ban raha hai')
  if (status === 'ready') return t('ready', 'tayyar hai')
  if (status === 'served') return t('served', 'de diya gaya')
  if (status === 'cancelled') return t('cancelled', 'cancel ho gaya')
  return t('new', 'naya')
}

function cartTitle(order: Order | undefined, type: OrderType, tableName: string | null, t: Translate): string {
  const base = order ? `${t('Order', 'Order')} ${order.number}` : t('New order', 'Naya order')
  if (type === 'dine-in' && tableName !== null) return `${base}, ${tableName}`
  return base
}

function orderTypeLabel(type: OrderType, t: Translate): string {
  if (type === 'dine-in') return t('Dine-in', 'Yahin khana')
  if (type === 'takeaway') return t('Takeaway', 'Parcel')
  if (type === 'delivery') return t('Delivery', 'Delivery')
  return t('Phone / WhatsApp', 'Phone / WhatsApp')
}

export default function Orders({ nav, initialOrderId }: Readonly<{ nav: Nav; initialOrderId?: string }>) {
  const { state, staff, update, audit } = useStore()
  const { t } = useLang()
  const [type, setType] = useState<OrderType>('dine-in')
  const [tableId, setTableId] = useState<string | null>(state.tables[0]?.id ?? null)
  const [orderId, setOrderId] = useState<string | null>(initialOrderId ?? null)
  const [categoryId, setCategoryId] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [optionsItem, setOptionsItem] = useState<MenuItem | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  const [pinForDiscount, setPinForDiscount] = useState(false)
  const [pendingDiscount, setPendingDiscount] = useState<DiscountInput | null>(null)
  const [sentMessage, setSentMessage] = useState('')
  const [customer, setCustomer] = useState<CustomerDraft>({ name: '', phone: '', address: '' })

  const order: Order | undefined = useMemo(
    () => findCurrentOrder(state, orderId, type, tableId),
    [state, orderId, type, tableId],
  )

  const items = filterMenuItems(state.items, categoryId, search)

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
        applyAddLine(target, line, item.id, variantName, modifiers, note)
      },
      { entity: 'orders', entityId: id, op: 'upsert', payload: { id, addedLine: line } },
    )
    setSentMessage('')
  }

  function changeQty(lineId: string, delta: number) {
    if (!order) return
    update((draft) => {
      applyQtyChange(draft.orders, order.id, lineId, delta)
    })
  }

  function sendToKitchen() {
    if (!order) return
    const unsent = order.lines.filter((l) => !l.sentAt)
    if (unsent.length === 0) {
      setSentMessage(t('Everything is already sent to the kitchen.', 'Sab kuch pehle hi Kitchen mein bheja ja chuka hai.'))
      return
    }
    update(
      (draft) => {
        markLinesSent(draft.orders, order.id)
      },
      { entity: 'orders', entityId: order.id, op: 'upsert', payload: { id: order.id, sentAt: nowIso() } },
    )
    setSentMessage(t('Sent to kitchen.', 'Order bheja gaya.'))
    setCartOpen(false)
  }

  function holdOrder() {
    if (!order) return
    update((draft) => {
      toggleHeldStatus(draft.orders, order.id)
    })
  }

  function applyDiscount(discount: DiscountInput, byName: string) {
    if (!order) return
    update((draft) => {
      applyOrderDiscount(draft.orders, order.id, discount, staff?.id ?? 'system', byName)
    })
    audit('discount', `Order ${order.number} discount ${discount.type} ${discount.value} approved by ${byName}`)
    setDiscountOpen(false)
    setPinForDiscount(false)
  }

  function handleDiscountSubmit(discount: DiscountInput) {
    if (discountNeedsManagerPin({ ...discount, byStaffId: '', reason: '' }, subtotal, state.outlet.discountLimitBps)) {
      setPendingDiscount(discount)
      setDiscountOpen(false)
      setPinForDiscount(true)
    } else {
      applyDiscount(discount, staff?.name ?? 'counter')
    }
  }

  const subtotal = order ? subtotalPaisa(order.lines) : 0
  const totals = billTotalsFor(order, state.outlet)
  const held = state.orders.filter((o) => o.status === 'held')
  const tableName = tableId ? (state.tables.find((t) => t.id === tableId)?.name ?? '') : null

  const cart = (
    <CartPanel
      title={cartTitle(order, type, tableName, t)}
      order={order}
      totals={totals}
      sentMessage={sentMessage}
      onChangeQty={changeQty}
      onHold={holdOrder}
      onDiscount={() => setDiscountOpen(true)}
      onSendToKitchen={sendToKitchen}
      onOpenBill={(id) => nav.go('bill', id)}
    />
  )

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 pb-32 pt-4 lg:grid-cols-[1fr_380px] lg:pb-8">
      <section>
        <TargetSelector
          type={type}
          tables={state.tables}
          tableId={tableId}
          customer={customer}
          hasOpenOrder={(id) => Boolean(openOrderForTable(state, id))}
          onSelectType={(nextType) => {
            setType(nextType)
            setOrderId(null)
          }}
          onSelectTable={(id) => {
            setTableId(id)
            setOrderId(null)
          }}
          onCustomerChange={setCustomer}
        />

        <HeldOrders
          held={held}
          onSelect={(o) => {
            setOrderId(o.id)
            setType(o.type)
            setTableId(o.tableId)
          }}
        />

        <div className="mt-4 flex gap-2">
          <input className={inputClass} placeholder={t('Search items', 'Item dhundo')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('Search items', 'Item dhundo')} />
        </div>
        <CategoryChips categories={state.categories} categoryId={categoryId} onSelect={setCategoryId} />

        <ItemGrid
          items={items}
          onAdd={(item) => addLine(item)}
          onOptions={setOptionsItem}
          onOpenMenu={() => nav.go('menu')}
        />
      </section>

      <aside className="sticky top-24 hidden h-fit rounded-3xl bg-white/70 p-4 lg:block">{cart}</aside>

      <MobileCartBar order={order} subtotal={subtotal} onOpen={() => setCartOpen(true)} />

      <OrderSheets
        cart={cart}
        cartOpen={cartOpen}
        onCloseCart={() => setCartOpen(false)}
        optionsItem={optionsItem}
        onCloseOptions={() => setOptionsItem(null)}
        onAddOptions={(item, variantName, variantDelta, modifiers, note) => {
          addLine(item, variantName, variantDelta, modifiers, note)
          setOptionsItem(null)
        }}
        discountOpen={discountOpen}
        subtotal={subtotal}
        onCloseDiscount={() => setDiscountOpen(false)}
        onSubmitDiscount={handleDiscountSubmit}
        pinForDiscount={pinForDiscount}
        pendingDiscount={pendingDiscount}
        onClosePin={() => setPinForDiscount(false)}
        onPinOk={(discount, name) => applyDiscount(discount, name)}
      />
    </div>
  )
}

function TargetSelector(
  props: Readonly<{
    type: OrderType
    tables: CafeTable[]
    tableId: string | null
    customer: CustomerDraft
    hasOpenOrder: (tableId: string) => boolean
    onSelectType: (type: OrderType) => void
    onSelectTable: (tableId: string) => void
    onCustomerChange: (customer: CustomerDraft) => void
  }>,
) {
  const { type, tables, tableId, customer } = props
  const { t } = useLang()
  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label={t('Order type', 'Order ki type')}>
        {(['dine-in', 'takeaway', 'delivery', 'phone'] as OrderType[]).map((orderType) => (
          <Chip key={orderType} active={type === orderType} onClick={() => props.onSelectType(orderType)}>
            {orderTypeLabel(orderType, t)}
          </Chip>
        ))}
      </div>

      {type === 'dine-in' ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label={t('Table', 'Table')}>
          {tables.map((table) => (
            <Chip key={table.id} active={tableId === table.id} onClick={() => props.onSelectTable(table.id)}>
              {table.name}
              {props.hasOpenOrder(table.id) ? ' *' : ''}
            </Chip>
          ))}
        </div>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Field label={t('Customer name', 'Customer ka naam')}><input className={inputClass} value={customer.name} onChange={(e) => props.onCustomerChange({ ...customer, name: e.target.value })} /></Field>
          <Field label={t('Phone', 'Phone number')}><input className={inputClass} inputMode="tel" value={customer.phone} onChange={(e) => props.onCustomerChange({ ...customer, phone: e.target.value })} /></Field>
          {type === 'delivery' ? (
            <Field label={t('Address', 'Pata')}><input className={inputClass} value={customer.address} onChange={(e) => props.onCustomerChange({ ...customer, address: e.target.value })} /></Field>
          ) : null}
        </div>
      )}
    </>
  )
}

function HeldOrders(props: Readonly<{ held: Order[]; onSelect: (order: Order) => void }>) {
  const { t } = useLang()
  if (!props.held.length) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{t('Held:', 'Ruka hua:')}</span>
      {props.held.map((o) => (
        <Chip key={o.id} onClick={() => props.onSelect(o)}>
          {t('Order', 'Order')} {o.number}, {formatRs(subtotalPaisa(o.lines))}
        </Chip>
      ))}
    </div>
  )
}

function CategoryChips(props: Readonly<{ categories: Category[]; categoryId: string; onSelect: (categoryId: string) => void }>) {
  const { t } = useLang()
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label={t('Categories', 'Category')}>
      <Chip active={props.categoryId === 'all'} onClick={() => props.onSelect('all')}>{t('All', 'Sab')}</Chip>
      {props.categories.map((category) => (
        <Chip key={category.id} active={props.categoryId === category.id} onClick={() => props.onSelect(category.id)}>{category.name}</Chip>
      ))}
    </div>
  )
}

function ItemGrid(
  props: Readonly<{
    items: MenuItem[]
    onAdd: (item: MenuItem) => void
    onOptions: (item: MenuItem) => void
    onOpenMenu: () => void
  }>,
) {
  const { t } = useLang()
  if (props.items.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title={t('No items here', 'Yahan koi item nahi')} text={t('Add items in Menu, or clear the search.', 'Menu mein item add karo, ya search saaf karo.')} action={<GhostButton onClick={props.onOpenMenu}>{t('Open Menu', 'Menu kholo')}</GhostButton>} />
      </div>
    )
  }
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {props.items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="min-h-24 rounded-3xl bg-white p-4 text-left shadow-sm transition active:scale-[0.99]"
          onClick={() => (item.variants.length || item.modifiers.length ? props.onOptions(item) : props.onAdd(item))}
        >
          {item.isDeal ? <span className="mb-1 inline-block rounded-full bg-amber-brand px-2 py-0.5 text-xs font-extrabold text-ink">{t('Deal', 'Deal')}</span> : null}
          <span className="block text-base font-bold leading-snug">{item.name}</span>
          {item.dealNote ? <span className="mt-0.5 block text-xs text-muted-brand">{item.dealNote}</span> : null}
          <span className="money mt-2 block text-[15px] font-extrabold text-mez">{formatRs(item.pricePaisa)}</span>
        </button>
      ))}
    </div>
  )
}

function CartLine(props: Readonly<{ line: OrderLine; onChangeQty: (lineId: string, delta: number) => void }>) {
  const { line } = props
  const { t } = useLang()
  return (
    <li className="rounded-2xl bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold">
            {line.name}
            {line.variantName ? <span className="text-muted-brand">, {line.variantName}</span> : null}
          </p>
          {line.modifiers.length ? <p className="text-xs text-muted-brand">{line.modifiers.map((m) => m.name).join(', ')}</p> : null}
          {line.note ? <p className="text-xs text-muted-brand">{line.note}</p> : null}
          <p className="text-xs font-semibold text-mez">{line.sentAt ? `${t('Sent', 'Bhej diya')}, ${kitchenStatusLabel(line.kitchenStatus, t)}` : t('Not sent yet', 'Abhi nahi bheja')}</p>
        </div>
        <p className="money text-[15px] font-bold">{formatRs(lineTotalPaisa(line))}</p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" aria-label={t('Remove one', 'Ek kam karo')} className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => props.onChangeQty(line.id, -1)}>-</button>
        <span className="money min-w-8 text-center font-bold">{line.qty}</span>
        <button type="button" aria-label={t('Add one', 'Ek aur add karo')} className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => props.onChangeQty(line.id, 1)}>+</button>
      </div>
    </li>
  )
}

function CartTotals(props: Readonly<{ totals: BillTotals }>) {
  const { totals } = props
  const { t } = useLang()
  return (
    <div className="mt-4 space-y-1 border-t border-deep/10 pt-3 text-sm">
      <p className="flex justify-between"><span>{t('Subtotal', 'Items ka total')}</span><span className="money font-semibold">{formatRs(totals.subtotalPaisa)}</span></p>
      {totals.discountPaisa ? <p className="flex justify-between"><span>{t('Discount', 'Discount')}</span><span className="money font-semibold">-{formatRs(totals.discountPaisa)}</span></p> : null}
      {totals.serviceChargePaisa ? <p className="flex justify-between"><span>{t('Service charge', 'Service charge')}</span><span className="money font-semibold">{formatRs(totals.serviceChargePaisa)}</span></p> : null}
      <p className="flex justify-between text-xs text-muted-brand"><span>{t('Tax shown at bill by payment method', 'Tax Bill par payment ke tareeqe se dikhega')}</span><span className="money">{formatRs(totals.taxPaisa)}</span></p>
      <p className="flex justify-between text-base font-extrabold text-deep"><span>{t('Total', 'Total')}</span><span className="money">{formatRs(totals.totalPaisa)}</span></p>
    </div>
  )
}

function CartPanel(
  props: Readonly<{
    title: string
    order: Order | undefined
    totals: BillTotals | null
    sentMessage: string
    onChangeQty: (lineId: string, delta: number) => void
    onHold: () => void
    onDiscount: () => void
    onSendToKitchen: () => void
    onOpenBill: (orderId: string) => void
  }>,
) {
  const { order, totals } = props
  const { t } = useLang()
  const hasLines = order !== undefined && order.lines.length > 0
  return (
    <div className="flex h-full flex-col">
      <h3 className="font-display text-lg font-extrabold text-deep">{props.title}</h3>
      {hasLines ? (
        <ul className="mt-3 flex-1 space-y-3 overflow-y-auto">
          {order.lines.map((line) => (
            <CartLine key={line.id} line={line} onChangeQty={props.onChangeQty} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-brand">{t('Tap items to add them here.', 'Item par tap karo, yahan add ho jayega.')}</p>
      )}
      {totals && hasLines ? <CartTotals totals={totals} /> : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <GhostButton disabled={!order} onClick={props.onHold}>{order?.status === 'held' ? t('Recall order', 'Order wapas lao') : t('Hold order', 'Order roko')}</GhostButton>
        <GhostButton disabled={!hasLines} onClick={props.onDiscount}>{t('Discount', 'Discount')}</GhostButton>
      </div>
      <PrimaryButton className="mt-2 w-full" disabled={!hasLines} onClick={props.onSendToKitchen}>
        {t('Send to Kitchen', 'Kitchen mein bhejo')}
      </PrimaryButton>
      <GhostButton className="mt-2 w-full" disabled={!hasLines} onClick={() => order && props.onOpenBill(order.id)}>
        {t('Open bill', 'Bill kholo')}
      </GhostButton>
      {props.sentMessage ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{props.sentMessage}</p> : null}
    </div>
  )
}

function MobileCartBar(props: Readonly<{ order: Order | undefined; subtotal: number; onOpen: () => void }>) {
  const { order } = props
  const { t } = useLang()
  return (
    <div className="fixed inset-x-0 bottom-20 z-30 px-4 lg:hidden">
      <button type="button" className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-deep px-5 font-bold text-cream shadow-lg" onClick={props.onOpen}>
        <span>{order ? `${order.lines.reduce((s, l) => s + l.qty, 0)} ${t('items', 'item')}` : t('No items yet', 'Abhi koi item nahi')}</span>
        <span className="money">{formatRs(props.subtotal)}</span>
        <span>{t('View order', 'Order dekho')}</span>
      </button>
    </div>
  )
}

function OrderSheets(
  props: Readonly<{
    cart: ReactNode
    cartOpen: boolean
    onCloseCart: () => void
    optionsItem: MenuItem | null
    onCloseOptions: () => void
    onAddOptions: (item: MenuItem, variantName: string, variantDelta: number, modifiers: OrderLine['modifiers'], note: string) => void
    discountOpen: boolean
    subtotal: number
    onCloseDiscount: () => void
    onSubmitDiscount: (discount: DiscountInput) => void
    pinForDiscount: boolean
    pendingDiscount: DiscountInput | null
    onClosePin: () => void
    onPinOk: (discount: DiscountInput, name: string) => void
  }>,
) {
  const { optionsItem, pendingDiscount } = props
  const { t } = useLang()
  return (
    <>
      {props.cartOpen ? (
        <Sheet title={t('Order', 'Order')} onClose={props.onCloseCart}>
          {props.cart}
        </Sheet>
      ) : null}

      {optionsItem ? (
        <OptionsSheet
          item={optionsItem}
          onClose={props.onCloseOptions}
          onAdd={(variantName, variantDelta, modifiers, note) => props.onAddOptions(optionsItem, variantName, variantDelta, modifiers, note)}
        />
      ) : null}

      {props.discountOpen ? (
        <DiscountSheet subtotal={props.subtotal} onClose={props.onCloseDiscount} onSubmit={props.onSubmitDiscount} />
      ) : null}

      {props.pinForDiscount && pendingDiscount ? (
        <ManagerPinSheet
          title={t('Discount approval', 'Discount ki manzoori')}
          onClose={props.onClosePin}
          onOk={(name) => props.onPinOk(pendingDiscount, name)}
        />
      ) : null}
    </>
  )
}

function OptionsSheet(
  props: Readonly<{
    item: MenuItem
    onClose: () => void
    onAdd: (variantName: string, variantDelta: number, modifiers: OrderLine['modifiers'], note: string) => void
  }>,
) {
  const { t } = useLang()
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
          <p className="mb-2 text-sm font-bold">{t('Size', 'Size')}</p>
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
          <p className="mb-2 text-sm font-bold">{t('Options', 'Extra cheezein')}</p>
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
      <Field label={t('Note for kitchen', 'Kitchen ke liye note')}>
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('For example, kam mirch', 'Masalan, kam mirch')} />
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
        {t('Add', 'Add karo')}, {formatRs(total)}
      </PrimaryButton>
    </Sheet>
  )
}

function DiscountSheet(
  props: Readonly<{ subtotal: number; onClose: () => void; onSubmit: (d: DiscountInput) => void }>,
) {
  const { t } = useLang()
  const [type, setType] = useState<'percent' | 'amount'>('percent')
  const [value, setValue] = useState('')
  const numeric = Number(value) || 0
  return (
    <Sheet title={t('Discount', 'Discount')} onClose={props.onClose}>
      <div className="mb-3 flex gap-2">
        <Chip active={type === 'percent'} onClick={() => setType('percent')}>{t('Percent', 'Feesad')}</Chip>
        <Chip active={type === 'amount'} onClick={() => setType('amount')}>{t('Amount Rs', 'Raqam Rs')}</Chip>
      </div>
      <Field label={type === 'percent' ? t('Discount percent', 'Discount feesad') : t('Discount amount in Rs', 'Discount ki raqam Rs mein')} hint={`${t('Subtotal', 'Items ka total')} ${formatRs(props.subtotal)}. ${t('Above the counter limit, a manager PIN is asked.', 'Counter ki limit se zyada ho to manager ka PIN manga jayega.')}`}>
        <input className={inputClass} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={numeric <= 0}
        onClick={() => props.onSubmit({ type, value: type === 'amount' ? Math.round(numeric * 100) : numeric })}
      >
        {t('Apply discount', 'Discount lagao')}
      </PrimaryButton>
    </Sheet>
  )
}
