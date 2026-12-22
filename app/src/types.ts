export type Role = 'owner' | 'manager' | 'counter' | 'waiter' | 'kitchen'
export type Station = 'kitchen' | 'chai'
export type OrderType = 'dine-in' | 'takeaway' | 'delivery' | 'phone'
export type OrderStatus = 'open' | 'held' | 'billed' | 'paid' | 'void'
export type KitchenStatus = 'new' | 'preparing' | 'ready' | 'served' | 'cancelled'
export type PaymentMethod = 'cash' | 'card' | 'jazzcash' | 'easypaisa' | 'raast' | 'udhaar'

export interface Outlet {
  id: string
  name: string
  city: string
  phone: string
  taxEnabled: boolean
  taxCashBps: number
  taxDigitalBps: number
  serviceChargeEnabled: boolean
  serviceChargeBps: number
  discountLimitBps: number
  printerWidthMm: 58 | 80
  printerMode: 'none' | 'browser' | 'bluetooth'
  paymentMethods: PaymentMethod[]
}

export interface Staff {
  id: string
  name: string
  role: Role
  pinSalt: string
  pinHash: string
  active: boolean
}

export interface Category {
  id: string
  name: string
  station: Station
  sort: number
}

export interface ItemOption {
  id: string
  name: string
  priceDeltaPaisa: number
}

export interface MenuItem {
  id: string
  categoryId: string
  name: string
  pricePaisa: number
  station: Station
  available: boolean
  version: number
  variants: ItemOption[]
  modifiers: ItemOption[]
  isDeal: boolean
  dealNote: string
}

export interface CafeTable {
  id: string
  name: string
  billRequested: boolean
  reserved: boolean
}

export interface OrderLine {
  id: string
  itemId: string
  name: string
  variantName: string
  unitPricePaisa: number
  qty: number
  modifiers: { name: string; priceDeltaPaisa: number }[]
  note: string
  station: Station
  kitchenStatus: KitchenStatus
  sentAt: string | null
  round: number
}

export interface Discount {
  type: 'percent' | 'amount'
  value: number
  byStaffId: string
  reason: string
}

export interface BillSnapshot {
  subtotalPaisa: number
  discountPaisa: number
  serviceChargePaisa: number
  taxPaisa: number
  totalPaisa: number
  taxBps: number
  serviceChargeBps: number
}

export interface Order {
  id: string
  number: number
  type: OrderType
  tableId: string | null
  customerName: string
  customerPhone: string
  address: string
  status: OrderStatus
  lines: OrderLine[]
  discount: Discount | null
  serviceChargeOn: boolean
  note: string
  createdAt: string
  createdBy: string
  billedAt: string | null
  billedTotals: BillSnapshot | null
  voidedAt: string | null
  voidReason: string
  mergedFromTableIds: string[]
  splitGroupId: string | null
}

export interface Payment {
  id: string
  orderId: string
  method: PaymentMethod
  amountPaisa: number
  tenderedPaisa: number
  customerName: string
  kind: 'payment' | 'correction'
  linkedPaymentId: string | null
  createdAt: string
  createdBy: string
}

export interface Expense {
  id: string
  category: string
  amountPaisa: number
  method: PaymentMethod
  note: string
  createdAt: string
  createdBy: string
}

export interface AuditEntry {
  id: string
  at: string
  byStaffId: string
  action: string
  detail: string
  reason: string
}

export interface DayClose {
  id: string
  date: string
  expectedCashPaisa: number
  countedCashPaisa: number
  variancePaisa: number
  closedBy: string
  closedAt: string
  reopenedBy: string | null
  reopenedAt: string | null
  reopenReason: string
}

export interface OutboxEntry {
  id: string
  entity: string
  entityId: string
  op: 'upsert' | 'append'
  payload: unknown
  at: string
  status: 'pending' | 'sent' | 'local'
  attempts: number
}

export interface AppState {
  isDemo: boolean
  setupComplete: boolean
  setupStep: number
  outlet: Outlet
  staff: Staff[]
  categories: Category[]
  items: MenuItem[]
  tables: CafeTable[]
  orders: Order[]
  payments: Payment[]
  expenses: Expense[]
  audit: AuditEntry[]
  dayCloses: DayClose[]
  outbox: OutboxEntry[]
  nextOrderNumber: number
  menuVersion: number
  lastSyncAt: string | null
}
