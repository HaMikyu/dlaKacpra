import { useMemo, useState } from 'react'
import { COLORS } from '../lib/seed'
import { uid } from '../lib/ids'
import { removePerson, upsertPerson } from '../lib/store'
import type { Person } from '../lib/types'
import { Employment } from '../lib/types'
import { btnGhost, btnPrimary, Field, inputClass, Modal } from './ui'

export function PersonForm(props: {
  person: Person | null
  onClose: () => void
}) {
  const base = props.person
  const [name, setName] = useState(base?.name ?? '')
  const [employment, setEmployment] = useState<Person['employment']>(base?.employment ?? Employment.Etat)
  const [canDoba, setCanDoba] = useState(base?.canDoba ?? false)
  const [prefersDoba, setPrefersDoba] = useState(base?.prefersDoba ?? false)
  const [target, setTarget] = useState(base?.targetDuties?.toString() ?? '')
  const [notes, setNotes] = useState(base?.notes ?? '')
  const [active, setActive] = useState(base?.active ?? true)
  const [color, setColor] = useState(base?.color ?? COLORS[0])

  function save() {
    if (!name.trim()) return
    upsertPerson({
      id: base?.id ?? uid(),
      name: name.trim(),
      employment,
      canDoba,
      prefersDoba: canDoba && prefersDoba,
      targetDuties: target === '' ? null : Number(target),
      color,
      active,
      notes,
    })
    props.onClose()
  }

  return (
    <Modal title={base ? 'Edycja osoby' : 'Nowa osoba'} onClose={props.onClose}>
      <div className="space-y-3">
        <Field label="Imię i nazwisko">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Forma">
            <select
              className={inputClass}
              value={employment}
              onChange={(e) => setEmployment(e.target.value as Person['employment'])}
            >
              <option value={Employment.Etat}>Etat</option>
              <option value={Employment.Luz}>Luźna / kontrakt</option>
            </select>
          </Field>
          <Field label="Cel dyżurów / msc">
            <input
              className={inputClass}
              inputMode="numeric"
              placeholder="auto"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={canDoba} onChange={(e) => setCanDoba(e.target.checked)} />
          Może robić doby (zajmuje dzień + noc)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefersDoba}
            disabled={!canDoba}
            onChange={(e) => setPrefersDoba(e.target.checked)}
          />
          Preferuje doby
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Aktywna w tym grafiku
        </label>
        <Field label="Kolor">
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="h-6 w-6 rounded-full border"
                style={{ background: c, outline: color === c ? '2px solid #1c1917' : undefined }}
              />
            ))}
          </div>
        </Field>
        <Field label="Notatka">
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="flex justify-between pt-2">
          {base ? (
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                removePerson(base.id)
                props.onClose()
              }}
            >
              Usuń
            </button>
          ) : (
            <span />
          )}
          <button type="button" className={btnPrimary} onClick={save}>
            Zapisz
          </button>
        </div>
      </div>
    </Modal>
  )
}

export function TeamView(props: { people: Person[] }) {
  const [editing, setEditing] = useState<Person | null | 'new'>(null)
  const etat = useMemo(() => props.people.filter((p) => p.employment === Employment.Etat), [props.people])
  const luz = useMemo(() => props.people.filter((p) => p.employment === Employment.Luz), [props.people])

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">Zespół</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            {etat.length} na etacie, {luz.length} luźnych. Etatowcom ustaw cel dyżurów — reszta
            uzupełnia luki. Doba = jeden dyżur osoby i dwa stanowiska.
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={() => setEditing('new')}>
          Dodaj osobę
        </button>
      </header>
      <Group title="Etat" people={etat} onEdit={setEditing} />
      <Group title="Luźni" people={luz} onEdit={setEditing} />
      {editing === 'new' ? <PersonForm person={null} onClose={() => setEditing(null)} /> : null}
      {editing && editing !== 'new' ? <PersonForm person={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}

function Group(props: { title: string; people: Person[]; onEdit: (p: Person) => void }) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
        {props.title} · {props.people.length}
      </h2>
      <div className="overflow-hidden rounded-xl border border-rule bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2 text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-3 py-2 font-medium">Osoba</th>
              <th className="px-3 py-2 font-medium">Doby</th>
              <th className="px-3 py-2 font-medium">Cel</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {props.people.map((p) => (
              <tr key={p.id} className="border-t border-rule">
                <td className="px-3 py-2">
                  <button type="button" className="flex items-center gap-2 text-left" onClick={() => props.onEdit(p)}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                    <span className="font-medium">{p.name}</span>
                  </button>
                </td>
                <td className="px-3 py-2 text-ink-soft">
                  {p.canDoba ? (p.prefersDoba ? 'tak, preferuje' : 'tak') : 'nie'}
                </td>
                <td className="px-3 py-2">{p.targetDuties ?? 'auto / brak'}</td>
                <td className="px-3 py-2 text-ink-soft">{p.active ? 'aktywna' : 'wyłączona'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
