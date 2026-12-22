import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './store/state'
import { GhostButton, Logo, ManagerPinSheet, PrimaryButton, Sheet, inputClass, roleLabel } from './components/ui'
import { LanguageToggle, useLang } from './lib/i18n'
import { getPinLimiter, verifyPin } from './lib/pin'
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

interface Nav {
  go: (next: string, id?: string, tableId?: string) => void
}

const NAV: { view: View; label: string; labelUr: string; roles: string[] }[] = [
  { view: 'orders', label: 'Orders', labelUr: 'Order', roles: ['owner', 'manager', 'counter', 'waiter'] },
  { view: 'tables', label: 'Tables', labelUr: 'Table', roles: ['owner', 'manager', 'counter', 'waiter'] },
  { view: 'kitchen', label: 'Kitchen', labelUr: 'Kitchen', roles: ['owner', 'manager', 'counter', 'waiter', 'kitchen'] },
  { view: 'menu', label: 'Menu', labelUr: 'Menu', roles: ['owner', 'manager', 'counter'] },
  { view: 'hisaab', label: 'Hisaab', labelUr: 'Hisaab', roles: ['owner', 'manager'] },
]

const ALLOWED_VIEWS: Record<string, View[]> = {
  owner: ['orders', 'tables', 'kitchen', 'bill', 'menu', 'hisaab', 'settings', 'setup'],
  manager: ['orders', 'tables', 'kitchen', 'bill', 'menu', 'hisaab', 'settings'],
  counter: ['orders', 'tables', 'kitchen', 'bill', 'menu'],
  waiter: ['orders', 'tables', 'kitchen'],
  kitchen: ['kitchen'],
}

function resolveEffectiveView(role: string, view: View): View {
  const allowed = ALLOWED_VIEWS[role] ?? ['kitchen']
  if (allowed.includes(view)) return view
  return allowed[0]
}

function syncSuffixText(
  syncMode: 'local' | 'supabase',
  pendingCount: number,
  t: (english: string, romanUrdu: string) => string,
): string {
  if (syncMode === 'local') return t(', saved on this device', ', isi phone mein save hai')
  if (pendingCount) return `, ${pendingCount} ${t('waiting to sync', 'sync hona baaki hain')}`
  return t(', synced', ', sync ho gaya')
}

function useKeyboardShortcuts(go: Nav['go'], role: string | null) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!role || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return
      }
      if (document.querySelector('dialog[open]')) return
      const map: Record<string, View> = {
        '1': 'orders',
        '2': 'tables',
        '3': 'menu',
        '4': 'hisaab',
        k: 'kitchen',
        b: 'bill',
        s: 'settings',
      }
      const next = map[event.key.toLowerCase()]
      if (next && (ALLOWED_VIEWS[role] ?? []).includes(next)) go(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role])
}

function LoadingScreen() {
  const { t } = useLang()
  return (
    <main className="flex min-h-svh items-center justify-center bg-deep text-cream">
      <div className="text-center">
        <Logo size={72} />
        <p className="mt-2 text-cream/80">{t('From table to kitchen, in one tap.', 'Table se Kitchen tak, aik tap mein.')}</p>
      </div>
    </main>
  )
}

function AppHeader(
  props: Readonly<{
    outletName: string
    online: boolean
    syncSuffix: string
    isDemo: boolean
    canManage: boolean
    staffLabel: string
    onKitchen: () => void
    onSettings: () => void
    onSwitchStaff: () => void
  }>,
) {
  const { t } = useLang()
  return (
    <header className="sticky top-0 z-40 border-b border-deep/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 py-2 sm:gap-3">
        <Logo size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-deep">{props.outletName}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-brand">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${props.online ? 'bg-mez' : 'bg-amber-brand'}`} aria-hidden />
            {props.online ? t('Online', 'Online') : t('Offline, billing works', 'Internet nahi hai, Bill phir bhi banega')}
            {props.syncSuffix}
          </p>
        </div>
        {props.isDemo ? (
          <span className="rounded-full bg-amber-brand px-3 py-1 text-xs font-extrabold text-ink">{t('Demo outlet', 'Demo outlet')}</span>
        ) : null}
        <button type="button" className="min-h-12 rounded-full bg-white px-4 text-sm font-bold" onClick={props.onKitchen}>
          {t('Kitchen', 'Kitchen')}
        </button>
        {props.canManage ? (
          <button type="button" className="min-h-12 rounded-full bg-white px-4 text-sm font-bold" onClick={props.onSettings}>
            {t('Settings', 'Settings')}
          </button>
        ) : null}
        <LanguageToggle />
        <button
          type="button"
          className="min-h-12 rounded-full bg-deep px-4 text-sm font-bold text-cream"
          onClick={props.onSwitchStaff}
          title={t('Switch staff', 'Staff badlein')}
        >
          {props.staffLabel}
        </button>
      </div>
    </header>
  )
}

function ScreenSwitch(props: Readonly<{ effectiveView: View; nav: Nav; orderId: string | undefined; tableId: string | undefined }>) {
  switch (props.effectiveView) {
    case 'orders':
      return (
        <Orders
          key={`${props.orderId ?? 'orders'}-${props.tableId ?? 'notable'}`}
          nav={props.nav}
          initialOrderId={props.orderId}
          initialTableId={props.tableId}
        />
      )
    case 'tables':
      return <Tables nav={props.nav} />
    case 'kitchen':
      return <Kitchen />
    case 'bill':
      return <Bill key={props.orderId ?? 'bill'} nav={props.nav} orderId={props.orderId} />
    case 'menu':
      return <Menu nav={props.nav} />
    case 'hisaab':
      return <Hisaab nav={props.nav} />
    case 'settings':
      return <Settings nav={props.nav} />
    case 'setup':
      return <Setup nav={props.nav} />
    default:
      return null
  }
}

function BottomNav(
  props: Readonly<{
    items: typeof NAV
    effectiveView: View
    onNavigate: (view: View) => void
  }>,
) {
  const { t } = useLang()
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-deep/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      aria-label={t('Main menu', 'Main menu')}
    >
      <div
        className="mx-auto grid max-w-xl"
        style={{ gridTemplateColumns: `repeat(${Math.max(props.items.length, 1)}, minmax(0, 1fr))` }}
      >
        {props.items.map((item) => (
          <button
            key={item.view}
            type="button"
            aria-current={props.effectiveView === item.view ? 'page' : undefined}
            className={`min-h-16 px-2 text-sm font-extrabold ${props.effectiveView === item.view ? 'text-mez' : 'text-muted-brand'}`}
            onClick={() => props.onNavigate(item.view)}
          >
            <span className={`mx-auto mb-0.5 block h-1.5 w-8 rounded-full ${props.effectiveView === item.view ? 'bg-amber-brand' : 'bg-transparent'}`} />
            {t(item.label, item.labelUr)}
          </button>
        ))}
      </div>
    </nav>
  )
}

function Shell() {
  const { t } = useLang()
  const { state, ready, staff, setStaff, online, pendingCount, syncMode, replaceState, saveError, loadError } = useStore()
  const [view, setView] = useState<View>('orders')
  const [orderId, setOrderId] = useState<string | undefined>(undefined)
  const [tableId, setTableId] = useState<string | undefined>(undefined)

  const nav: Nav = {
    go: (next: string, id?: string, nextTableId?: string) => {
      setView(next as View)
      setOrderId(id)
      setTableId(nextTableId)
      window.scrollTo({ top: 0 })
    },
  }

  useKeyboardShortcuts(nav.go, staff?.role ?? null)

  if (!ready) {
    return <LoadingScreen />
  }

  if (!state.setupComplete) {
    return <Setup nav={nav} />
  }

  if (!staff) {
    return <SignIn onDemo={async () => replaceState(await demoState())} />
  }

  const visibleNav = NAV.filter((item) => item.roles.includes(staff.role))
  const effectiveView = resolveEffectiveView(staff.role, view)

  return (
    <div className="min-h-svh bg-cream">
      <AppHeader
        outletName={state.outlet.name}
        online={online}
        syncSuffix={syncSuffixText(syncMode, pendingCount, t)}
        isDemo={state.isDemo}
        canManage={staff.role === 'owner' || staff.role === 'manager'}
        staffLabel={`${staff.name.split(' ')[0]}, ${roleLabel(staff.role, t)}`}
        onKitchen={() => nav.go('kitchen')}
        onSettings={() => nav.go('settings')}
        onSwitchStaff={() => {
          setStaff(null)
          setView('orders')
          setOrderId(undefined)
          setTableId(undefined)
        }}
      />

      {saveError || loadError ? (
        <p role="alert" className="mx-auto max-w-xl px-4 pt-3 text-sm font-bold text-chili">
          {t('Data could not be saved on this device. Billing still works, do not close the app.', 'Data isi phone mein save nahi ho saka. Bill phir bhi banega, app band na karein.')}
        </p>
      ) : null}
      <main className="pb-24">
        <ScreenSwitch effectiveView={effectiveView} nav={nav} orderId={orderId} tableId={tableId} />
      </main>

      <BottomNav items={visibleNav} effectiveView={effectiveView} onNavigate={(next) => nav.go(next)} />
    </div>
  )
}

const limiter = getPinLimiter()

function SignIn({ onDemo }: Readonly<{ onDemo: () => Promise<void> }>) {
  const { t } = useLang()
  const { state, setStaff } = useStore()
  const [selectedId, setSelectedId] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [demoConfirmOpen, setDemoConfirmOpen] = useState(false)

  async function signIn() {
    if (limiter.locked) {
      setError(t('Too many wrong PINs. Wait one minute and try again.', 'Bohat dafa ghalat PIN laga. Aik minute ruk kar phir koshish karein.'))
      return
    }
    const person = state.staff.find((s) => s.id === selectedId && s.active)
    if (person && (await verifyPin(pin, person.pinSalt, person.pinHash))) {
      limiter.recordSuccess()
      setError('')
      setPin('')
      setStaff(person)
      return
    }
    limiter.recordFailure()
    setError(t('Wrong PIN. Try again.', 'PIN ghalat hai. Phir koshish karein.'))
    setPin('')
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-deep px-4 py-10 text-cream">
      <div className="w-full max-w-md rounded-3xl bg-cream p-6 text-ink shadow-xl">
        <div className="mb-4 flex justify-center">
          <LanguageToggle />
        </div>
        <div className="flex justify-center">
          <Logo size={56} />
        </div>
        <p className="mt-1 text-center text-sm text-muted-brand">{t('From table to kitchen, in one tap.', 'Table se Kitchen tak, aik tap mein.')}</p>
        <h1 className="mt-5 text-center font-display text-2xl font-extrabold text-deep">{state.outlet.name}</h1>
        <p className="text-center text-sm text-muted-brand">{t('Choose your name and enter your PIN.', 'Apna naam chunein aur apna PIN likhein.')}</p>
        <div className="mt-4 grid gap-2">
          {state.staff
            .filter((s) => s.active)
            .map((person) => (
              <button
                key={person.id}
                type="button"
                aria-pressed={selectedId === person.id}
                className={`min-h-14 rounded-2xl px-4 text-left font-bold ${selectedId === person.id ? 'bg-mez text-cream' : 'bg-white'}`}
                onClick={() => {
                  setSelectedId(person.id)
                  setError('')
                  setPin('')
                }}
              >
                {person.name} <span className="text-sm font-semibold opacity-80">, {roleLabel(person.role, t)}</span>
              </button>
            ))}
        </div>
        {state.staff.filter((s) => s.active).length === 0 ? (
          <p className="mt-3 rounded-xl bg-chili/10 p-3 text-center text-sm font-bold text-chili">
            {t('No active staff found. Ask the owner to check setup and staff PINs.', 'Koi chalu staff nahi mila. Malik se setup aur staff PIN check karwayein.')}
          </p>
        ) : null}
        <input
          className={`${inputClass} mt-4 text-center text-2xl tracking-[0.5em]`}
          inputMode="numeric"
          maxLength={4}
          type="password"
          value={pin}
          aria-label={t('PIN', 'PIN')}
          placeholder={t('PIN', 'PIN')}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ''))
            setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && pin.length === 4) void signIn()
          }}
        />
        {error ? <p className="mt-2 text-center text-sm font-semibold text-chili">{error}</p> : null}
        <PrimaryButton className="mt-4 w-full" disabled={pin.length !== 4 || !selectedId} onClick={() => void signIn()}>
          {t('Sign in', 'Andar jayein')}
        </PrimaryButton>
        {state.isDemo ? (
          <p className="mt-3 text-center text-xs text-muted-brand">
            {t(
              'Demo PINs: owner 1234, manager 2345, counter 3456, waiter 4567, kitchen 5678.',
              'Demo PIN: Malik 1234, manager 2345, counter 3456, waiter 4567, Kitchen 5678.',
            )}
          </p>
        ) : (
          <GhostButton className="mt-2 w-full" onClick={() => setDemoConfirmOpen(true)}>
            {t('Open demo outlet for testing', 'Testing ke liye demo outlet kholein')}
          </GhostButton>
        )}
        {demoConfirmOpen ? (
          <Sheet title={t('Replace this outlet with the demo?', 'Is outlet ko demo se badal dein?')} onClose={() => setDemoConfirmOpen(false)}>
            <p className="mb-3 text-sm font-semibold text-chili">
              {t(
                'Warning: this wipes the real outlet data on this device and replaces it with demo data. Export first if you need the data. Owner PIN is required.',
                'Khabardar: is se is device par asal outlet ka data mit jayega aur demo data aa jayega. Data chahiye to pehle export kar lein. Malik ka PIN lazmi hai.',
              )}
            </p>
            <ManagerPinSheet
              ownerOnly
              title={t('Confirm demo wipe', 'Demo wipe confirm karein')}
              onClose={() => setDemoConfirmOpen(false)}
              onOk={() => {
                setDemoConfirmOpen(false)
                void onDemo()
              }}
            />
          </Sheet>
        ) : null}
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
