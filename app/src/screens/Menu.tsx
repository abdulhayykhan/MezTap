import { useState } from 'react'
import { useStore } from '../store/state'
import type { Category, MenuItem, Station } from '../types'
import { Chip, EmptyState, Field, GhostButton, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { newId, nowIso } from '../lib/ids'
import { useLang } from '../lib/i18n'
import type { Nav } from './Orders'

export default function Menu({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
  const { state, staff, update } = useStore()
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [message, setMessage] = useState('')
  const canEdit = staff?.role === 'owner' || staff?.role === 'manager'

  function toggleAvailable(item: MenuItem) {
    update(
      (draft) => {
        const target = draft.items.find((i) => i.id === item.id)
        if (target) target.available = !target.available
      },
      { entity: 'menu_items', entityId: item.id, op: 'upsert', payload: { id: item.id, available: !item.available } },
    )
  }

  if (staff && staff.role !== 'owner' && staff.role !== 'manager' && staff.role !== 'counter') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <EmptyState title={t('Menu is for counter and manager', 'Menu counter aur manager ke liye hai')} text={t('Waiter and kitchen cannot edit the menu.', 'Waiter aur Kitchen Menu edit nahi kar sakte.')} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 lg:pb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold text-deep">{t('Menu', 'Menu')}</h2>
        {canEdit ? (
          <div className="flex gap-2">
            <GhostButton onClick={() => setAddingCategory(true)}>{t('Add category', 'Category shamil karein')}</GhostButton>
            <PrimaryButton
              disabled={state.categories.length === 0}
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
              {t('Add item', 'Item shamil karein')}
            </PrimaryButton>
          </div>
        ) : null}
      </div>
      {message ? <p className="mb-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      {!canEdit ? <p className="mb-3 text-sm font-semibold text-muted-brand">{t('Counter can only switch items on or off. Price and item editing is manager work.', 'Counter sirf item on ya off kar sakta hai. Price aur item edit karna manager ka kaam hai.')}</p> : null}
      <p className="mb-4 text-sm text-muted-brand">
        {t(
          'Price changes are versioned. Old bills keep the price that was charged. Menu version',
          'Price badalne ka record rehta hai. Purane Bill par wahi price rehta hai jo liya gaya tha. Menu version',
        )}{' '}
        {state.menuVersion}.
      </p>

      {state.categories.length === 0 ? (
        <EmptyState
          title={t('Menu is empty', 'Menu khaali hai')}
          text={t('Add a category and items, or ask the owner to finish setup.', 'Category aur item add karein, ya Malik se setup mukammal karwayein.')}
          action={staff?.role === 'owner' ? <GhostButton onClick={() => nav.go('setup')}>{t('Open setup', 'Setup kholein')}</GhostButton> : undefined}
        />
      ) : (
        state.categories.map((category) => (
          <section key={category.id} className="mb-6">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-extrabold text-deep">
                {category.name}{' '}
                <span className="text-sm font-semibold text-muted-brand">
                  ({category.station === 'chai' ? t('Chai counter', 'Chai counter') : t('Kitchen', 'Kitchen')})
                </span>
              </h3>
              {canEdit ? <GhostButton onClick={() => setEditingCategory(category)}>{t('Edit category', 'Category edit karein')}</GhostButton> : null}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {state.items
                .filter((item) => item.categoryId === category.id)
                .map((item) => (
                  <div key={item.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ${item.available ? '' : 'opacity-50'}`}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold">
                        {item.name}
                        {item.isDeal ? <span className="ml-2 rounded-full bg-amber-brand px-2 py-0.5 text-xs font-extrabold">{t('Deal', 'Deal')}</span> : null}
                      </p>
                      <p className="money text-[15px] font-semibold text-mez">{formatRs(item.pricePaisa)}</p>
                      {item.variants.length ? <p className="text-xs text-muted-brand">{item.variants.map((v) => v.name).join(', ')}</p> : null}
                    </div>
                    <button
                      type="button"
                      aria-label={item.available ? t(`Mark off ${item.name}`, `${item.name} band karein`) : t(`Mark on ${item.name}`, `${item.name} chalu karein`)}
                      className={`min-h-12 rounded-full px-4 text-sm font-extrabold ${item.available ? 'bg-mez text-cream' : 'bg-cream text-muted-brand'}`}
                      onClick={() => toggleAvailable(item)}
                    >
                      {item.available ? t('On', 'On') : t('Off', 'Off')}
                    </button>
                    {canEdit ? <GhostButton onClick={() => setEditing(structuredClone(item))}>{t('Edit', 'Edit karein')}</GhostButton> : null}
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
            const entry = priceChanged
              ? {
                  id: newId(),
                  at: nowIso(),
                  byStaffId: staff?.id ?? 'system',
                  action: 'price-change',
                  detail: `${saved.name} now ${formatRs(saved.pricePaisa)}`,
                  reason: '',
                }
              : null
            update(
              (draft) => {
                if (isNew) draft.items.push(saved)
                else {
                  const index = draft.items.findIndex((i) => i.id === saved.id)
                  if (index >= 0) draft.items[index] = { ...saved, version: saved.version + (priceChanged ? 1 : 0) }
                }
                if (priceChanged) draft.menuVersion += 1
                if (entry) draft.audit = [entry, ...draft.audit].slice(0, 1000)
              },
              { entity: 'menu_items', entityId: saved.id, op: 'upsert', payload: saved },
            )
            setMessage(t(`Saved ${saved.name}, ${formatRs(saved.pricePaisa)}.`, `${saved.name} save ho gaya, ${formatRs(saved.pricePaisa)}.`))
            setEditing(null)
          }}
          onDelete={
            state.items.some((i) => i.id === editing.id)
              ? () => {
                  const entry = {
                    id: newId(),
                    at: nowIso(),
                    byStaffId: staff?.id ?? 'system',
                    action: 'menu-item-delete',
                    detail: `${editing.name} deleted from menu`,
                    reason: '',
                  }
                  update(
                    (draft) => {
                      draft.items = draft.items.filter((i) => i.id !== editing.id)
                      draft.audit = [entry, ...draft.audit].slice(0, 1000)
                    },
                    { entity: 'menu_items', entityId: editing.id, op: 'upsert', payload: { id: editing.id, deleted: true } },
                  )
                  setMessage(t(`Deleted ${editing.name}. Old bills keep their lines.`, `${editing.name} delete ho gaya. Purane Bill par us ki lines rehti hain.`))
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
            if (state.categories.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())) {
              setMessage(t('A category with this name already exists.', 'Is naam ki category pehle se hai.'))
              return
            }
            update((draft) => {
              draft.categories.push({ id: newId(), name, station, sort: draft.categories.length + 1 })
            })
            setAddingCategory(false)
          }}
        />
      ) : null}

      {editingCategory ? (
        <CategorySheet
          initial={editingCategory}
          onClose={() => setEditingCategory(null)}
          onSave={(name, station) => {
            if (state.categories.some((c) => c.id !== editingCategory.id && c.name.trim().toLowerCase() === name.trim().toLowerCase())) {
              setMessage(t('A category with this name already exists.', 'Is naam ki category pehle se hai.'))
              return
            }
            update(
              (draft) => {
                const target = draft.categories.find((c) => c.id === editingCategory.id)
                if (target) {
                  target.name = name
                  target.station = station
                }
                for (const item of draft.items) {
                  if (item.categoryId === editingCategory.id) item.station = station
                }
              },
              { entity: 'categories', entityId: editingCategory.id, op: 'upsert', payload: { id: editingCategory.id, name, station } },
            )
            setMessage(t(`Category saved: ${name}.`, `Category save ho gayi: ${name}.`))
            setEditingCategory(null)
          }}
        />
      ) : null}
    </div>
  )
}

function parseOptions(text: string, existing: MenuItem['variants']): { options: MenuItem['variants']; error: string | null } {
  const options: MenuItem['variants'] = []
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    const [namePart, extraPart] = line.split(',').map((part) => part.trim())
    if (!namePart) return { options, error: 'name' }
    const extra = extraPart === undefined || extraPart === '' ? 0 : Number(extraPart)
    if (!Number.isFinite(extra) || extra < 0) return { options, error: namePart }
    const prior = existing.find((o) => o.name.trim().toLowerCase() === namePart.toLowerCase())
    options.push({ id: prior?.id ?? newId(), name: namePart, priceDeltaPaisa: rupeesToPaisa(extra) })
  }
  return { options, error: null }
}

function ItemSheet(props: Readonly<{ item: MenuItem; onClose: () => void; onSave: (item: MenuItem) => void; onDelete?: () => void }>) {
  const { t } = useLang()
  const { state } = useStore()
  const [item, setItem] = useState<MenuItem>(props.item)
  const [price, setPrice] = useState(item.pricePaisa ? String(item.pricePaisa / 100) : '')
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [variantText, setVariantText] = useState(item.variants.map((v) => `${v.name}, ${v.priceDeltaPaisa / 100}`).join('\n'))
  const [modifierText, setModifierText] = useState(item.modifiers.map((m) => `${m.name}, ${m.priceDeltaPaisa / 100}`).join('\n'))

  return (
    <Sheet title={item.name ? t(`Edit ${item.name}`, `${item.name} edit karein`) : t('Add item', 'Item shamil karein')} onClose={props.onClose}>
      <div className="grid gap-3">
        <Field label={t('Item name', 'Item ka naam')}>
          <input className={inputClass} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
        </Field>
        <Field label={t('Price in Rs', 'Price, Rs mein')}>
          <input className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label={t('Category', 'Category')}>
          <select className={inputClass} value={item.categoryId} onChange={(e) => setItem({ ...item, categoryId: e.target.value })}>
            {state.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="flex gap-2">
          <Chip active={item.station === 'kitchen'} onClick={() => setItem({ ...item, station: 'kitchen' })}>{t('Kitchen', 'Kitchen')}</Chip>
          <Chip active={item.station === 'chai'} onClick={() => setItem({ ...item, station: 'chai' })}>{t('Chai counter', 'Chai counter')}</Chip>
          <Chip active={item.isDeal} onClick={() => setItem({ ...item, isDeal: !item.isDeal })}>{t('Deal', 'Deal')}</Chip>
        </div>
        {item.isDeal ? (
          <Field label={t('Deal includes', 'Deal mein shamil hai')}>
            <input
              className={inputClass}
              value={item.dealNote}
              onChange={(e) => setItem({ ...item, dealNote: e.target.value })}
              placeholder={t('Zinger, fries, cold drink', 'Zinger, fries, cold drink')}
            />
          </Field>
        ) : null}
        <Field
          label={t('Sizes, one per line', 'Sizes, har line mein ek')}
          hint={t('Name, extra Rs. For example: Large, 120', 'Naam, extra Rs. Misal ke tor par: Large, 120')}
        >
          <textarea className={inputClass} rows={3} value={variantText} onChange={(e) => setVariantText(e.target.value)} />
        </Field>
        <Field
          label={t('Options, one per line', 'Options, har line mein ek')}
          hint={t('Name, extra Rs. For example: Extra cheese, 80', 'Naam, extra Rs. Misal ke tor par: Extra cheese, 80')}
        >
          <textarea className={inputClass} rows={3} value={modifierText} onChange={(e) => setModifierText(e.target.value)} />
        </Field>
      </div>
      {error ? <p className="mt-3 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton
        className="mt-4 w-full"
        disabled={!item.name.trim() || !item.categoryId}
        onClick={() => {
          const priceNumber = Number(price)
          if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
            setError(t('Price must be more than zero Rs. For example, 450 or 450.50.', 'Price zero se zyada Rs honi chahiye. Misal, 450 ya 450.50.'))
            return
          }
          const variants = parseOptions(variantText, item.variants)
          if (variants.error) {
            setError(t(`Size extra price cannot be negative or wrong: ${variants.error}.`, `Size ki extra price negative ya ghalat nahi ho sakti: ${variants.error}.`))
            return
          }
          const modifiers = parseOptions(modifierText, item.modifiers)
          if (modifiers.error) {
            setError(t(`Option extra price cannot be negative or wrong: ${modifiers.error}.`, `Option ki extra price negative ya ghalat nahi ho sakti: ${modifiers.error}.`))
            return
          }
          props.onSave({
            ...item,
            name: item.name.trim(),
            pricePaisa: rupeesToPaisa(priceNumber),
            variants: variants.options,
            modifiers: modifiers.options,
          })
        }}
      >
        {t('Save item', 'Item save karein')}
      </PrimaryButton>
      {props.onDelete && !confirmDelete ? (
        <GhostButton className="mt-2 w-full text-chili" onClick={() => setConfirmDelete(true)}>
          {t('Delete item', 'Item delete karein')}
        </GhostButton>
      ) : null}
      {props.onDelete && confirmDelete ? (
        <div className="mt-3 rounded-2xl bg-chili/10 p-3">
          <p className="text-sm font-bold text-chili">{t(`Delete ${item.name} from the menu? Old bills keep their lines.`, `${item.name} Menu se delete kar dein? Purane Bill par us ki lines rehti hain.`)}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <GhostButton onClick={() => setConfirmDelete(false)}>{t('Keep item', 'Item rakho')}</GhostButton>
            <PrimaryButton onClick={props.onDelete}>{t('Yes, delete', 'Haan, delete karo')}</PrimaryButton>
          </div>
        </div>
      ) : null}
    </Sheet>
  )
}

function CategorySheet(props: Readonly<{ onClose: () => void; onSave: (name: string, station: Station) => void; initial?: Category }>) {
  const { t } = useLang()
  const [name, setName] = useState(props.initial?.name ?? '')
  const [station, setStation] = useState<Station>(props.initial?.station ?? 'kitchen')
  return (
    <Sheet title={props.initial ? t('Edit category', 'Category edit karein') : t('Add category', 'Category shamil karein')} onClose={props.onClose}>
      <Field label={t('Category name', 'Category ka naam')}>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('For example, BBQ', 'Misal ke tor par, BBQ')}
        />
      </Field>
      <div className="mt-3 flex gap-2">
        <Chip active={station === 'kitchen'} onClick={() => setStation('kitchen')}>{t('Kitchen', 'Kitchen')}</Chip>
        <Chip active={station === 'chai'} onClick={() => setStation('chai')}>{t('Chai counter', 'Chai counter')}</Chip>
      </div>
      <PrimaryButton className="mt-4 w-full" disabled={!name.trim()} onClick={() => props.onSave(name.trim(), station)}>
        {t('Save category', 'Category save karein')}
      </PrimaryButton>
    </Sheet>
  )
}
