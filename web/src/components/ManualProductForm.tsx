import { useState } from 'react'
import { productsApi } from '../sealed/api'
import type { Product } from '../sealed/products'
import { MoneyInput } from './MoneyInput'
import { FIELD_ROW, FieldGroup, FormShell } from './MovementForm'

const KINDS = ['Kit', 'Blister', 'Deck', 'Lata', 'Caixa especial', 'Booster Box', 'ETB', 'Outro']
const INPUT = 'min-w-0 flex-1 bg-transparent text-right text-callout outline-none placeholder:text-muted'

type Props = { accessKey: string; onClose: () => void; onCreated: (product: Product) => void }

/** A sealed product the catalog doesn't have (kits sold only in Brazil...). Its price comes from the Liga link. */
export function ManualProductForm({ accessKey, onClose, onCreated }: Props) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState('Kit')
  const [year, setYear] = useState('')
  const [typed, setTyped] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const validYear = year === '' || /^\d{4}$/.test(year)

  const save = async () => {
    setSaving(true)
    setMessage('')
    try {
      const product = await productsApi().manualCreate(accessKey, name.trim(), kind, year ? Number(year) : null, typed || null)
      onCreated(product)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Não deu para salvar. Tente de novo.')
      setSaving(false)
    }
  }

  return (
    <FormShell title="Cadastrar lacrado" onClose={onClose} onSubmit={save} canSave={name.trim().length >= 3 && validYear && !saving} saving={saving} message={message}>
      <FieldGroup>
        <label className={FIELD_ROW}>
          <span className="shrink-0">Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus placeholder="Kit Banca Pikachu" className={INPUT} />
        </label>
        <label className={FIELD_ROW}>
          <span>Tipo</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="bg-transparent text-right text-callout text-muted outline-none">
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className={FIELD_ROW}>
          <span>Ano</span>
          <input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="Opcional" className={INPUT} />
        </label>
      </FieldGroup>
      <FieldGroup>
        <MoneyInput label="Valor que você acha que vale" valueCents={typed} onChange={setTyped} />
      </FieldGroup>
      <p className="px-4 text-footnote text-muted">
        O valor que você digita aparece só como informação e não entra na carteira. O valor de verdade vem da Liga: depois de salvar, toque em
        "Escolher na Liga".
      </p>
    </FormShell>
  )
}
