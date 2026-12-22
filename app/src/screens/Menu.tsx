import { useState } from 'react'
import { useStore } from '../store/state'
import type { MenuItem, Station } from '../types'
import { Chip, EmptyState, Field, GhostButton, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { newId } from '../lib/ids'
import type { Nav } from './Orders'

export default function Menu({ nav }: { nav: Nav }) {
  const { state, staff, update, audit } = useStore()
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)
  const canEdit = staff?.role === 'owner' || staff?.role === 'manager'

  function toggleAvailable(item: MenuItem) {
    update((draft) => {
      const target = draft.items.find((i) => i.id === item.id)
      if (target) target.available = !target.available
    })
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 lg:pb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold text-deep">Menu</h2>
        {canEdit ? (
          <div className="flex gap-2">
            <GhostButton onClick={() => setAddingCategory(true)}>Add category</GhostButton>
            <PrimaryButton
              onClick={() =>
                setEditing({
                  id: newId(),
                  categoryId: state.categories[0]?.id ?? '',
                  name: '',
                  pricePaisa: 0,
                  station: 'kitchen',
                  available: true,
                  version: 1,
                  variants: [],
                  modifiers: [],
                  isDeal: false,
                  dealNote: '',
                })
              }
            >
              Add item
            </PrimaryButton>
          </div>
        ) : null}
      </div>
      <p className="mb-4 text-sm text-muted-brand">
        Price changes are versioned. Old bills keep the price that was charged. Menu version {state.menuVersion}.
      </p>

      {state.categories.length === 0 ? (
        <EmptyState title="Menu is empty" text="Finish setup to add your menu, or start the demo outlet from the sign-in screen." action={<GhostButton onClick={() => nav.go('setup')}>Open setup</GhostButton>} />
      ) : (
        state.categories.map((category) => (
          <section key={category.id} className="mb-6">
            <h3 className="mb-2 font-display text-lg font-extrabold text-deep">
              {category.name} <span className="text-sm font-semibold text-muted-brand">({category.station === 'chai' ? 'Chai counter' : 'Kitchen'})</span>
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {state.items
                .filter((item) => item.categoryId === category.id)
                .map((item) => (
                  <div key={item.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ${item.available ? '' : 'opacity-50'}`}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold">
                        {item.name}
                        {item.isDeal ? <span className="ml-2 rounded-full bg-amber-brand px-2 py-0.5 text-xs font-extrabold">Deal</span> : null}
                      </p>
                      <p className="money text-[15px] font-semibold text-mez">{formatRs(item.pricePaisa)}</p>
                      {item.variants.length ? <p className="text-xs text-muted-brand">{item.variants.map((v) => v.name).join(', ')}</p> : null}
                    </div>
                    <button
                      type="button"
                      aria-label={`${item.available ? 'Mark off' : 'Mark on'} ${item.name}`}
                      className={`min-h-12 rounded-full px-4 text-sm font-extrabold ${item.available ? 'bg-mez text-cream' : 'bg-cream text-muted-brand'}`}
                      onClick={() => toggleAvailable(item)}
                    >
                      {item.available ? 'On' : 'Off'}
                    </button>
                    {canEdit ? <GhostButton onClick={() => setEditing(structuredClone(item))}>Edit</GhostButton> : null}
                  </div>
                ))}
            </div>
          </section>
        ))
      )}

      {editing ? (
        <ItemSheet
          item={editing}
          onClose={() => setEditing(null)}
          onSave={(saved) => {
            const isNew = !state.items.some((i) => i.id === saved.id)
            const priceChanged = !isNew && state.items.find((i) => i.id === saved.id)?.pricePaisa !== saved.pricePaisa
            update(
              (draft) => {
                if (isNew) draft.items.push(saved)
                else {
                  const index = draft.items.findIndex((i) => i.id === saved.id)
                  if (index >= 0) draft.items[index] = { ...saved, version: saved.version + (priceChanged ? 1 : 0) }
                }
                if (priceChanged) draft.menuVersion += 1
              },
              { entity: 'menu_items', entityId: saved.id, op: 'upsert', payload: saved },
            )
            if (priceChanged) audit('price-change', `${saved.name} now ${formatRs(saved.pricePaisa)}`)
            setEditing(null)
          }}
          onDelete={
            state.items.some((i) => i.id === editing.id)
              ? () => {
                  update((draft) => {
                    draft.items = draft.items.filter((i) => i.id !== editing.id)
                  })
                  setEditing(null)
                }
              : undefined
          }
        />
      ) : null}

      {addingCategory ? (
        <CategorySheet
          onClose={() => setAddingCategory(false)}
          onSave={(name, station) => {
            update((draft) => {
              draft.categories.push({ id: newId(), name, station, sort: draft.categories.length + 1 })
            })
            setAddingCategory(false)
          }}
        />
      ) : null}
    </div>
  )
}

function ItemSheet(props: { item: MenuItem; onClose: () => void; onSave: (item: MenuItem) => void; onDelete?: () => void }) {
  const { state } = useStore()
  const [item, setItem] = useState<MenuItem>(props.item)
  const [price, setPrice] = useState(String(Math.round(item.pricePaisa / 100)))
  const [variantText, setVariantText] = useState(item.variants.map((v) => `${v.name}, ${Math.round(v.priceDeltaPaisa / 100)}`).join('\n'))
  const [modifierText, setModifierText] = useState(item.modifiers.map((m) => `${m.name}, ${Math.round(m.priceDeltaPaisa / 100)}`).join('\n'))

  function parseOptions(text: string) {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, extra] = line.split(',').map((part) => part.trim())
        return { id: newId(), name, priceDeltaPaisa: rupeesToPaisa(Number(extra) || 0) }
      })
      .filter((option) => option.name)
  }

  return (
    <Sheet title={item.name ? `Edit ${item.name}` : 'Add item'} onClose={props.onClose}>
      <div className="grid gap-3">
        <Field label="Item name">
          <input className={inputClass} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
        </Field>
        <Field label="Price in Rs">
          <input className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Category">
          <select className={inputClass} value={item.categoryId} onChange={(e) => setItem({ ...item, categoryId: e.target.value })}>
            {state.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="flex gap-2">
          <Chip active={item.station === 'kitchen'} onClick={() => setItem({ ...item, station: 'kitchen' })}>Kitchen</Chip>
          <Chip active={item.station === 'chai'} onClick={() => setItem({ ...item, station: 'chai' })}>Chai counter</Chip>
          <Chip active={item.isDeal} onClick={() => setItem({ ...item, isDeal: !item.isDeal })}>Deal</Chip>
        </div>
        {item.isDeal ? (
          <Field label="Deal includes">
            <input className={inputClass} value={item.dealNote} onChange={(e) => setItem({ ...item, dealNote: e.target.value })} placeholder="Zinger, fries, cold drink" />
          </Field>
        ) : null}
        <Field label="Sizes, one per line" hint="Name, extra Rs. For example: Large, 120">
          <textarea className={inputClass} rows={3} value={variantText} onChange={(e) => setVariantText(e.target.value)} />
        </Field>
        <Field label="Options, one per line" hint="Name, extra Rs. For example: Extra cheese, 80">
          <textarea className={inputClass} rows={3} value={modifierText} onChange={(e) => setModifierText(e.target.value)} />
        </Field>
      </div>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={!item.name.trim() || !item.categoryId}
        onClick={() =>
          props.onSave({
            ...item,
            name: item.name.trim(),
            pricePaisa: rupeesToPaisa(Number(price) || 0),
            variants: parseOptions(variantText),
            modifiers: parseOptions(modifierText),
          })
        }
      >
        Save item
      </PrimaryButton>
      {props.onDelete ? (
        <GhostButton className="mt-2 w-full text-chili" onClick={props.onDelete}>
          Delete item
        </GhostButton>
      ) : null}
    </Sheet>
  )
}

function CategorySheet(props: { onClose: () => void; onSave: (name: string, station: Station) => void }) {
  const [name, setName] = useState('')
  const [station, setStation] = useState<Station>('kitchen')
  return (
    <Sheet title="Add category" onClose={props.onClose}>
      <Field label="Category name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example, BBQ" />
      </Field>
      <div className="mt-3 flex gap-2">
        <Chip active={station === 'kitchen'} onClick={() => setStation('kitchen')}>Kitchen</Chip>
        <Chip active={station === 'chai'} onClick={() => setStation('chai')}>Chai counter</Chip>
      </div>
      <PrimaryButton className="mt-4 w-full" disabled={!name.trim()} onClick={() => props.onSave(name.trim(), station)}>
        Save category
      </PrimaryButton>
    </Sheet>
  )
}
