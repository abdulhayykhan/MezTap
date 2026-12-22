import { useState } from 'react'
import { useStore } from '../store/state'
import type { MenuItem, Station } from '../types'
import { Chip, EmptyState, Field, GhostButton, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { newId } from '../lib/ids'
import { useLang } from '../lib/i18n'
import type { Nav } from './Orders'

export default function Menu({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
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
        <h2 className="font-display text-2xl font-extrabold text-deep">{t('Menu', 'Menu')}</h2>
        {canEdit ? (
          <div className="flex gap-2">
            <GhostButton onClick={() => setAddingCategory(true)}>{t('Add category', 'Category shamil karein')}</GhostButton>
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
              {t('Add item', 'Item shamil karein')}
            </PrimaryButton>
          </div>
        ) : null}
      </div>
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
          text={t(
            'Finish setup to add your menu, or start the demo outlet from the sign-in screen.',
            'Setup mukammal karke apna Menu shamil karein, ya sign-in screen se demo outlet shuru karein.',
          )}
          action={<GhostButton onClick={() => nav.go('setup')}>{t('Open setup', 'Setup kholein')}</GhostButton>}
        />
      ) : (
        state.categories.map((category) => (
          <section key={category.id} className="mb-6">
            <h3 className="mb-2 font-display text-lg font-extrabold text-deep">
              {category.name}{' '}
              <span className="text-sm font-semibold text-muted-brand">
                ({category.station === 'chai' ? t('Chai counter', 'Chai counter') : t('Kitchen', 'Kitchen')})
              </span>
            </h3>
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

function ItemSheet(props: Readonly<{ item: MenuItem; onClose: () => void; onSave: (item: MenuItem) => void; onDelete?: () => void }>) {
  const { t } = useLang()
  const { state } = useStore()
  const [item, setItem] = useState<MenuItem>(props.item)
  const [price, setPrice] = useState(String(Math.round(item.pricePaisa / 100)))
  const [variantText, setVariantText] = useState(item.variants.map((v) => `${v.name}, ${Math.round(v.priceDeltaPaisa / 100)}`).join('\n'))
  const [modifierText, setModifierText] = useState(item.modifiers.map((m) => `${m.name}, ${Math.round(m.priceDeltaPaisa / 100)}`).join('\n'))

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
        {t('Save item', 'Item save karein')}
      </PrimaryButton>
      {props.onDelete ? (
        <GhostButton className="mt-2 w-full text-chili" onClick={props.onDelete}>
          {t('Delete item', 'Item delete karein')}
        </GhostButton>
      ) : null}
    </Sheet>
  )
}

function CategorySheet(props: Readonly<{ onClose: () => void; onSave: (name: string, station: Station) => void }>) {
  const { t } = useLang()
  const [name, setName] = useState('')
  const [station, setStation] = useState<Station>('kitchen')
  return (
    <Sheet title={t('Add category', 'Category shamil karein')} onClose={props.onClose}>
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
