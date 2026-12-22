import type { AppState, Category, MenuItem, Outlet, Staff } from '../types'
import { newId } from '../lib/ids'
import { hashPin, newSalt } from '../lib/pin'
import { rupeesToPaisa } from '../lib/money'

export function emptyOutlet(): Outlet {
  return {
    id: newId(),
    name: '',
    city: 'Karachi',
    phone: '',
    taxEnabled: true,
    taxCashBps: 1500,
    taxDigitalBps: 800,
    serviceChargeEnabled: true,
    serviceChargeBps: 500,
    discountLimitBps: 1000,
    printerWidthMm: 80,
    printerMode: 'browser',
    paymentMethods: ['cash', 'card', 'jazzcash', 'easypaisa'],
  }
}

export function emptyState(): AppState {
  return {
    isDemo: false,
    setupComplete: false,
    setupStep: 0,
    outlet: emptyOutlet(),
    staff: [],
    categories: [],
    items: [],
    tables: [],
    orders: [],
    payments: [],
    expenses: [],
    audit: [],
    dayCloses: [],
    outbox: [],
    nextOrderNumber: 1,
    menuVersion: 1,
    lastSyncAt: null,
  }
}

async function makeStaff(name: string, role: Staff['role'], pin: string): Promise<Staff> {
  const salt = newSalt()
  return { id: newId(), name, role, pinSalt: salt, pinHash: await hashPin(pin, salt), active: true }
}

const MODIFIERS = [
  { name: 'Extra cheese', rupees: 80 },
  { name: 'Less spicy', rupees: 0 },
  { name: 'Extra spicy', rupees: 0 },
  { name: 'No onion', rupees: 0 },
  { name: 'Extra sauce', rupees: 50 },
]

/** Cheese and spice modifiers only fit burger, roll, and sandwich items. */
function kitchenModifiers(): MenuItem['modifiers'] {
  return MODIFIERS.map((m) => ({ id: newId(), name: m.name, priceDeltaPaisa: rupeesToPaisa(m.rupees) }))
}

function item(categoryId: string, name: string, rupees: number, station: MenuItem['station'], extra?: Partial<MenuItem>): MenuItem {
  return {
    id: newId(),
    categoryId,
    name,
    pricePaisa: rupeesToPaisa(rupees),
    station,
    available: true,
    version: 1,
    variants: [],
    modifiers: [],
    isDeal: false,
    dealNote: '',
    ...extra,
  }
}

/**
 * Clearly labelled demo outlet for testing and pitch videos on the real
 * product. Demo data never mixes with a real outlet: it replaces local
 * state only after an explicit tap, and the header always shows Demo.
 * Demo PINs: owner 1234, manager 2345, counter 3456, waiter 4567, kitchen 5678.
 */
export async function demoState(): Promise<AppState> {
  const burgers: Category = { id: newId(), name: 'Burgers and Rolls', station: 'kitchen', sort: 1 }
  const desi: Category = { id: newId(), name: 'Desi', station: 'kitchen', sort: 2 }
  const chai: Category = { id: newId(), name: 'Chai and Drinks', station: 'chai', sort: 3 }
  const deals: Category = { id: newId(), name: 'Deals', station: 'kitchen', sort: 0 }

  const items: MenuItem[] = [
    item(deals.id, 'Student Deal', 499, 'kitchen', { isDeal: true, dealNote: 'Zinger, fries, cold drink' }),
    item(deals.id, 'Family Deal', 1499, 'kitchen', { isDeal: true, dealNote: '4 zingers, 2 fries, 1.5L drink' }),
    item(burgers.id, 'Zinger Burger', 450, 'kitchen', {
      modifiers: kitchenModifiers(),
      variants: [
        { id: newId(), name: 'Regular', priceDeltaPaisa: 0 },
        { id: newId(), name: 'Cheese', priceDeltaPaisa: rupeesToPaisa(70) },
        { id: newId(), name: 'Double', priceDeltaPaisa: rupeesToPaisa(220) },
      ],
    }),
    item(burgers.id, 'Chicken Roll', 320, 'kitchen', { modifiers: kitchenModifiers() }),
    item(burgers.id, 'Masala Fries', 250, 'kitchen', {
      variants: [
        { id: newId(), name: 'Regular', priceDeltaPaisa: 0 },
        { id: newId(), name: 'Large', priceDeltaPaisa: rupeesToPaisa(120) },
      ],
    }),
    item(burgers.id, 'Club Sandwich', 420, 'kitchen', { modifiers: kitchenModifiers() }),
    item(desi.id, 'Chicken Biryani', 350, 'kitchen', {
      variants: [
        { id: newId(), name: 'Single', priceDeltaPaisa: 0 },
        { id: newId(), name: 'Double', priceDeltaPaisa: rupeesToPaisa(250) },
      ],
    }),
    item(desi.id, 'Chicken Karahi Half', 950, 'kitchen'),
    item(desi.id, 'Daal Fry', 300, 'kitchen'),
    item(desi.id, 'Naan', 60, 'kitchen'),
    item(chai.id, 'Doodh Patti Chai', 120, 'chai'),
    item(chai.id, 'Kashmiri Chai', 200, 'chai'),
    item(chai.id, 'Cold Drink', 100, 'chai'),
    item(chai.id, 'Mint Margarita', 250, 'chai'),
    item(chai.id, 'Kulfa Falooda', 350, 'chai'),
  ]

  const state = emptyState()
  state.isDemo = true
  state.setupComplete = true
  state.outlet = { ...emptyOutlet(), name: 'Demo Cafe', city: 'Karachi', phone: '0300 0000000' }
  state.staff = [
    await makeStaff('Demo Owner', 'owner', '1234'),
    await makeStaff('Demo Manager', 'manager', '2345'),
    await makeStaff('Demo Counter', 'counter', '3456'),
    await makeStaff('Demo Waiter', 'waiter', '4567'),
    await makeStaff('Demo Kitchen', 'kitchen', '5678'),
  ]
  state.categories = [deals, burgers, desi, chai]
  state.items = items
  state.tables = Array.from({ length: 12 }, (_, i) => ({
    id: newId(),
    name: `T${i + 1}`,
    billRequested: false,
    reserved: false,
  }))
  return state
}

export interface MenuTemplate {
  name: string
  categories: { name: string; station: Category['station']; items: { name: string; rupees: number }[] }[]
}

export const MENU_TEMPLATES: MenuTemplate[] = [
  {
    name: 'Fast food',
    categories: [
      { name: 'Burgers and Rolls', station: 'kitchen', items: [{ name: 'Zinger Burger', rupees: 450 }, { name: 'Chicken Roll', rupees: 320 }, { name: 'Masala Fries', rupees: 250 }] },
      { name: 'Drinks', station: 'chai', items: [{ name: 'Cold Drink', rupees: 100 }, { name: 'Mint Margarita', rupees: 250 }] },
    ],
  },
  {
    name: 'Cafe',
    categories: [
      { name: 'Coffee and Chai', station: 'chai', items: [{ name: 'Doodh Patti Chai', rupees: 120 }, { name: 'Cappuccino', rupees: 350 }, { name: 'Cold Coffee', rupees: 400 }] },
      { name: 'Snacks', station: 'kitchen', items: [{ name: 'Club Sandwich', rupees: 420 }, { name: 'Loaded Fries', rupees: 450 }] },
    ],
  },
  {
    name: 'Chai and snacks',
    categories: [
      { name: 'Chai', station: 'chai', items: [{ name: 'Doodh Patti Chai', rupees: 120 }, { name: 'Kashmiri Chai', rupees: 200 }] },
      { name: 'Snacks', station: 'kitchen', items: [{ name: 'Samosa', rupees: 80 }, { name: 'Pakora Plate', rupees: 250 }, { name: 'Bun Kabab', rupees: 180 }] },
    ],
  },
  {
    name: 'Pizza',
    categories: [
      { name: 'Pizza', station: 'kitchen', items: [{ name: 'Chicken Tikka Pizza Small', rupees: 699 }, { name: 'Chicken Tikka Pizza Medium', rupees: 1099 }, { name: 'Garlic Bread', rupees: 299 }] },
      { name: 'Drinks', station: 'chai', items: [{ name: 'Cold Drink 1.5L', rupees: 220 }] },
    ],
  },
  {
    name: 'BBQ',
    categories: [
      { name: 'BBQ', station: 'kitchen', items: [{ name: 'Chicken Tikka Leg', rupees: 380 }, { name: 'Seekh Kabab 4 pc', rupees: 520 }, { name: 'Malai Boti', rupees: 650 }] },
      { name: 'Bread and Drinks', station: 'chai', items: [{ name: 'Naan', rupees: 60 }, { name: 'Cold Drink', rupees: 100 }] },
    ],
  },
]
