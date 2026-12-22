import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './store/state'
import { GhostButton, Logo, PrimaryButton, ROLE_LABELS, inputClass } from './components/ui'
import { PinRateLimiter, verifyPin } from './lib/pin'
import { demoState } from './store/seed'
import Orders from './screens/Orders'
import Tables from './screens/Tables'
import Kitchen from './screens/Kitchen'
import Bill from './screens/Bill'
import Menu from './screens/Menu'
import Hisaab from './screens/Hisaab'
import Settings from './screens/Settings'
import Setup from './screens/Setup'

type View = 'orders' | 'tables' | 'menu' | 'hisaab' | 'kitchen' | 'bill' | 'settings' | 'setup'

const NAV: { view: View; label: string; roles: string[] }[] = [
  { view: 'orders', label: 'Orders', roles: ['owner', 'manager', 'counter', 'waiter'] },
  { view: 'tables', label: 'Tables', roles: ['owner', 'manager', 'counter', 'waiter'] },
  { view: 'menu', label: 'Menu', roles: ['owner', 'manager', 'counter'] },
  { view: 'hisaab', label: 'Hisaab', roles: ['owner', 'manager'] },
]

function Shell() {
  const { state, ready, staff, setStaff, online, pendingCount, syncMode, replaceState } = useStore()
  const [view, setView] = useState<View>('orders')
  const [orderId, setOrderId] = useState<string | undefined>(undefined)

  const nav = {
    go: (next: string, id?: string) => {
      setView(next as View)
      setOrderId(id)
      window.scrollTo({ top: 0 })
    },
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.target as HTMLElement)?.tagName === 'INPUT' || (event.target as HTMLElement)?.tagName === 'TEXTAREA') return
      const map: Record<string, View> = { '1': 'orders', '2': 'tables', '3': 'menu', '4': 'hisaab', k: 'kitchen', b: 'bill' }
      const next = map[event.key.toLowerCase()]
      if (next) nav.go(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-deep text-cream">
        <div className="text-center">
          <Logo size={72} />
          <p className="mt-2 text-cream/80">Table se kitchen tak, aik tap mein.</p>
        </div>
      </main>
    )
  }

  if (!state.setupComplete) {
    return <Setup nav={nav} />
  }

  if (!staff) {
    return <SignIn onDemo={async () => replaceState(await demoState())} />
  }

  const isDemo = state.outlet.name === 'Demo Cafe'
  const visibleNav = NAV.filter((item) => item.roles.includes(staff.role))
  const effectiveView: View =
    staff.role === 'kitchen' && view !== 'kitchen'
      ? 'kitchen'
      : staff.role === 'waiter' && (view === 'hisaab' || view === 'menu' || view === 'settings')
        ? 'tables'
        : view

  return (
    <div className="min-h-svh bg-cream">
      <header className="sticky top-0 z-40 border-b border-deep/10 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-2">
          <Logo size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-deep">{state.outlet.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-brand">
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${online ? 'bg-mez' : 'bg-amber-brand'}`} aria-hidden />
              {online ? 'Online' : 'Offline, billing works'}
              {syncMode === 'local' ? ', saved on this device' : pendingCount ? `, ${pendingCount} waiting to sync` : ', synced'}
            </p>
          </div>
          {isDemo ? <span className="rounded-full bg-amber-brand px-3 py-1 text-xs font-extrabold text-ink">Demo outlet</span> : null}
          <button type="button" className="min-h-12 rounded-full bg-white px-4 text-sm font-bold" onClick={() => nav.go('kitchen')}>
            Kitchen
          </button>
          {staff.role === 'owner' || staff.role === 'manager' ? (
            <button type="button" className="hidden min-h-12 rounded-full bg-white px-4 text-sm font-bold sm:block" onClick={() => nav.go('settings')}>
              Settings
            </button>
          ) : null}
          <button
            type="button"
            className="min-h-12 rounded-full bg-deep px-4 text-sm font-bold text-cream"
            onClick={() => setStaff(null)}
            title="Switch staff"
          >
            {staff.name.split(' ')[0]}, {ROLE_LABELS[staff.role]}
          </button>
        </div>
      </header>

      <main>
        {effectiveView === 'orders' ? <Orders key={orderId ?? 'orders'} nav={nav} initialOrderId={orderId} /> : null}
        {effectiveView === 'tables' ? <Tables nav={nav} /> : null}
        {effectiveView === 'kitchen' ? <Kitchen /> : null}
        {effectiveView === 'bill' ? <Bill key={orderId ?? 'bill'} nav={nav} orderId={orderId} /> : null}
        {effectiveView === 'menu' ? <Menu nav={nav} /> : null}
        {effectiveView === 'hisaab' ? <Hisaab nav={nav} /> : null}
        {effectiveView === 'settings' ? <Settings nav={nav} /> : null}
        {effectiveView === 'setup' ? <Setup nav={nav} /> : null}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-deep/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Main">
        <div className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${Math.max(visibleNav.length, 1)}, minmax(0, 1fr))` }}>
          {visibleNav.map((item) => (
            <button
              key={item.view}
              type="button"
              aria-current={effectiveView === item.view ? 'page' : undefined}
              className={`min-h-16 px-2 text-sm font-extrabold ${effectiveView === item.view ? 'text-mez' : 'text-muted-brand'}`}
              onClick={() => nav.go(item.view)}
            >
              <span className={`mx-auto mb-0.5 block h-1.5 w-8 rounded-full ${effectiveView === item.view ? 'bg-amber-brand' : 'bg-transparent'}`} />
              {item.label}
            </button>
          ))}
          {staff.role === 'kitchen' ? (
            <button type="button" className="min-h-16 px-2 text-sm font-extrabold text-mez" onClick={() => nav.go('kitchen')}>
              <span className="mx-auto mb-0.5 block h-1.5 w-8 rounded-full bg-amber-brand" />
              Kitchen
            </button>
          ) : null}
        </div>
      </nav>
    </div>
  )
}

const limiter = new PinRateLimiter()

function SignIn({ onDemo }: { onDemo: () => Promise<void> }) {
  const { state, setStaff } = useStore()
  const [selectedId, setSelectedId] = useState(state.staff.find((s) => s.active)?.id ?? '')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  async function signIn() {
    if (limiter.locked) {
      setError('Too many wrong PINs. Wait one minute and try again.')
      return
    }
    const person = state.staff.find((s) => s.id === selectedId && s.active)
    if (person && (await verifyPin(pin, person.pinSalt, person.pinHash))) {
      limiter.recordSuccess()
      setStaff(person)
      return
    }
    limiter.recordFailure()
    setError('Wrong PIN. Try again.')
    setPin('')
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-deep px-4 py-10 text-cream">
      <div className="w-full max-w-md rounded-3xl bg-cream p-6 text-ink shadow-xl">
        <div className="flex justify-center">
          <Logo size={56} />
        </div>
        <p className="mt-1 text-center text-sm text-muted-brand">Table se kitchen tak, aik tap mein.</p>
        <h1 className="mt-5 text-center font-display text-2xl font-extrabold text-deep">{state.outlet.name}</h1>
        <p className="text-center text-sm text-muted-brand">Choose your name and enter your PIN.</p>
        <div className="mt-4 grid gap-2">
          {state.staff
            .filter((s) => s.active)
            .map((person) => (
              <button
                key={person.id}
                type="button"
                className={`min-h-14 rounded-2xl px-4 text-left font-bold ${selectedId === person.id ? 'bg-mez text-cream' : 'bg-white'}`}
                onClick={() => setSelectedId(person.id)}
              >
                {person.name} <span className="text-sm font-semibold opacity-80">, {ROLE_LABELS[person.role]}</span>
              </button>
            ))}
        </div>
        <input
          className={`${inputClass} mt-4 text-center text-2xl tracking-[0.5em]`}
          inputMode="numeric"
          maxLength={4}
          type="password"
          value={pin}
          aria-label="PIN"
          placeholder="PIN"
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && pin.length === 4) void signIn()
          }}
        />
        {error ? <p className="mt-2 text-center text-sm font-semibold text-chili">{error}</p> : null}
        <PrimaryButton className="mt-4 w-full" disabled={pin.length !== 4 || !selectedId} onClick={() => void signIn()}>
          Sign in
        </PrimaryButton>
        {state.outlet.name !== 'Demo Cafe' ? (
          <GhostButton className="mt-2 w-full" onClick={() => void onDemo()}>
            Open demo outlet for testing
          </GhostButton>
        ) : (
          <p className="mt-3 text-center text-xs text-muted-brand">Demo PINs: owner 1234, manager 2345, counter 3456, waiter 4567, kitchen 5678.</p>
        )}
      </div>
    </main>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
