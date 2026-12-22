import { useState, type ReactNode } from 'react'
import { PinRateLimiter, verifyPin } from '../lib/pin'
import { useStore } from '../store/state'
import type { Role } from '../types'

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/icons/icon.svg" alt="" width={size} height={size} className="rounded-[22%]" />
      <span className="font-display text-2xl font-extrabold tracking-tight text-deep">
        MezTap<span className="text-amber-brand">.</span>
      </span>
    </span>
  )
}

export function PrimaryButton(props: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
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

export function GhostButton(props: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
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

export function Chip(props: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold ${
        props.active ? 'bg-deep text-cream' : 'border border-deep/15 bg-white text-ink'
      }`}
    >
      {props.children}
    </button>
  )
}

export function Field(props: { label: string; children: ReactNode; hint?: string }) {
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

export function Sheet(props: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-deep/50 p-0 sm:items-center sm:p-4" role="dialog" aria-label={props.title}>
      <div className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-deep">{props.title}</h2>
          <button type="button" onClick={props.onClose} aria-label="Close" className="min-h-12 min-w-12 rounded-full bg-white text-lg font-bold">
            x
          </button>
        </div>
        {props.children}
      </div>
    </div>
  )
}

export function EmptyState(props: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-deep/25 bg-white/70 p-6 text-center">
      <p className="font-display text-lg font-bold text-deep">{props.title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-brand">{props.text}</p>
      {props.action ? <div className="mt-4">{props.action}</div> : null}
    </div>
  )
}

const limiter = new PinRateLimiter()

/** Ask for a manager or owner PIN. Calls onOk only after a correct PIN. */
export function ManagerPinSheet(props: { title: string; onClose: () => void; onOk: (staffName: string) => void }) {
  const { state } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const managers = state.staff.filter((s) => s.active && (s.role === 'owner' || s.role === 'manager'))

  async function submit() {
    if (limiter.locked) {
      setError('Too many wrong PINs. Wait one minute and try again.')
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
    setError('Wrong PIN. Ask the manager or owner.')
    setPin('')
  }

  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <p className="mb-3 text-sm text-muted-brand">A manager or owner PIN is needed for this.</p>
      <Field label="Manager PIN">
        <input
          className={inputClass}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          type="password"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="4 digit PIN"
        />
      </Field>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton className="mt-4 w-full" disabled={pin.length !== 4} onClick={() => void submit()}>
        Confirm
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
