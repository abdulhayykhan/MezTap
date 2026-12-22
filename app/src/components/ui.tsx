import { useEffect, useState, type ReactNode } from 'react'
import { getPinLimiter, verifyPin } from '../lib/pin'
import { useLang } from '../lib/i18n'
import { useStore } from '../store/state'
import type { Role } from '../types'

export function Logo({ size = 40 }: Readonly<{ size?: number }>) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/icons/icon.svg" alt="" width={size} height={size} className="rounded-[22%]" />
      <span className="font-display text-2xl font-extrabold tracking-tight text-deep">
        MezTap<span className="text-amber-brand">.</span>
      </span>
    </span>
  )
}

export function PrimaryButton(props: Readonly<{ children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }>) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className={`min-h-14 rounded-2xl bg-mez px-5 text-base font-bold text-cream shadow-sm transition active:scale-[0.99] disabled:opacity-40 ${props.className ?? ''}`}
    >
      {props.children}
    </button>
  )
}

export function GhostButton(props: Readonly<{ children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }>) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className={`min-h-12 rounded-2xl border border-deep/15 bg-white px-4 text-sm font-semibold text-ink disabled:opacity-40 ${props.className ?? ''}`}
    >
      {props.children}
    </button>
  )
}

export function Chip(props: Readonly<{ children: ReactNode; active?: boolean; onClick?: () => void; disabled?: boolean }>) {
  return (
    <button
      type="button"
      aria-pressed={Boolean(props.active)}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
        props.active ? 'bg-deep text-cream' : 'border border-deep/15 bg-white text-ink'
      }`}
    >
      {props.children}
    </button>
  )
}

export function Field(props: Readonly<{ label: string; children: ReactNode; hint?: string }>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{props.label}</span>
      {props.children}
      {props.hint ? <span className="mt-1 block text-xs text-muted-brand">{props.hint}</span> : null}
    </label>
  )
}

export const inputClass =
  'min-h-12 w-full rounded-xl border border-deep/20 bg-white px-3 text-base text-ink placeholder:text-muted-brand'

export function Sheet(props: Readonly<{ title: string; onClose: () => void; children: ReactNode }>) {
  const { t } = useLang()
  const { onClose } = props
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <dialog
      open
      aria-label={props.title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-deep/50 p-0 text-inherit sm:items-center sm:p-4"
    >
      <div className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-deep">{props.title}</h2>
          <button type="button" onClick={props.onClose} aria-label={t('Close', 'Band karein')} className="min-h-12 min-w-12 rounded-full bg-white text-lg font-bold">
            x
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  )
}

export function EmptyState(props: Readonly<{ title: string; text: string; action?: ReactNode }>) {
  return (
    <div className="rounded-3xl border border-dashed border-deep/25 bg-white/70 p-6 text-center">
      <p className="font-display text-lg font-bold text-deep">{props.title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-brand">{props.text}</p>
      {props.action ? <div className="mt-4">{props.action}</div> : null}
    </div>
  )
}

const limiter = getPinLimiter()

/** Ask for a manager or owner PIN. Calls onOk only after a correct PIN. */
export function ManagerPinSheet(props: Readonly<{ title: string; onClose: () => void; onOk: (staffName: string) => void; ownerOnly?: boolean }>) {
  const { t } = useLang()
  const { state } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const managers = state.staff.filter((s) => s.active && (props.ownerOnly ? s.role === 'owner' : s.role === 'owner' || s.role === 'manager'))

  async function submit() {
    if (limiter.locked) {
      setError(t('Too many wrong PINs. Wait one minute and try again.', 'Bohat dafa ghalat PIN laga. Aik minute ruk kar phir koshish karein.'))
      return
    }
    for (const person of managers) {
      if (await verifyPin(pin, person.pinSalt, person.pinHash)) {
        limiter.recordSuccess()
        props.onOk(person.name)
        return
      }
    }
    limiter.recordFailure()
    setError(t('Wrong PIN. Ask the manager or owner.', 'PIN ghalat hai. Manager ya malik se poochein.'))
    setPin('')
  }

  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <p className="mb-3 text-sm text-muted-brand">{props.ownerOnly ? t('The owner PIN is needed for this. This cannot be undone.', 'Is ke liye Malik ka PIN chahiye. Yeh wapas nahi hoga.') : t('A manager or owner PIN is needed for this.', 'Is ke liye manager ya Malik ka PIN chahiye.')}</p>
      <Field label={props.ownerOnly ? t('Owner PIN', 'Malik ka PIN') : t('Manager PIN', 'Manager ka PIN')}>
        <input
          className={inputClass}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          type="password"
          value={pin}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError('') }}
          placeholder={t('4 digit PIN', '4 number ka PIN')}
        />
      </Field>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton className="mt-4 w-full" disabled={pin.length !== 4} onClick={() => void submit()}>
        {t('Confirm', 'Confirm karein')}
      </PrimaryButton>
    </Sheet>
  )
}

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Manager',
  counter: 'Counter',
  waiter: 'Waiter',
  kitchen: 'Kitchen',
}

export const ROLE_LABELS_UR: Record<Role, string> = {
  owner: 'Malik',
  manager: 'Manager',
  counter: 'Counter',
  waiter: 'Waiter',
  kitchen: 'Kitchen',
}

/** Role label in the current language. Pass t from useLang(). */
export function roleLabel(role: Role, t: (english: string, romanUrdu: string) => string): string {
  return t(ROLE_LABELS[role], ROLE_LABELS_UR[role])
}
