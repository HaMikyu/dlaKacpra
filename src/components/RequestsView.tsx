import { useMemo, useState } from 'react'
import { monthDays, monthLabel } from '../lib/calendar'
import { addRequestRange, removeRequest } from '../lib/store'
import type { Person, Request } from '../lib/types'
import { RequestKind, Strength } from '../lib/types'
import { btnGhost, btnPrimary, Field, inputClass, Modal } from './ui'

const KIND_LABEL: Record<Request['kind'], string> = {
  off: 'Wolne',
  want_day: 'Chce dzień',
  want_night: 'Chce noc',
  want_doba: 'Chce dobę',
  vacation: 'Urlop',
  sick: 'L4',
}

export function RequestsView(props: {
  year: number
  month: number
  people: Person[]
  requests: Request[]
}) {
  const [open, setOpen] = useState(false)
  const days = monthDays(props.year, props.month)
  const monthReqs = useMemo(
    () =>
      props.requests.filter((r) => r.date.startsWith(`${props.year}-${String(props.month).padStart(2, '0')}-`)),
    [props.requests, props.year, props.month],
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">Prośby</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            Twarde — solver musi je uszanować. Miękkie — stara się, ale pokrycie 6/5 jest ważniejsze.
            Urlop i L4 blokują cały dzień.
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
          Dodaj prośbę
        </button>
      </header>

      <div className="overflow-hidden rounded-xl border border-rule bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2 text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-3 py-2 font-medium">Osoba</th>
              <th className="px-3 py-2 font-medium">Dzień</th>
              <th className="px-3 py-2 font-medium">Prośba</th>
              <th className="px-3 py-2 font-medium">Siła</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {monthReqs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-ink-soft">
                  Brak próśb w {monthLabel(props.year, props.month)}.
                </td>
              </tr>
            ) : (
              monthReqs
                .slice()
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((r) => {
                  const person = props.people.find((p) => p.id === r.personId)
                  return (
                    <tr key={r.id} className="border-t border-rule">
                      <td className="px-3 py-2 font-medium">{person?.name ?? '—'}</td>
                      <td className="px-3 py-2">
                        {r.date.slice(8)} {days.find((d) => d.date === r.date)?.label}
                      </td>
                      <td className="px-3 py-2">
                        {KIND_LABEL[r.kind]}
                        {r.note ? <span className="block text-xs text-ink-soft">{r.note}</span> : null}
                      </td>
                      <td className="px-3 py-2">{r.strength === 'hard' ? 'twarda' : 'miękka'}</td>
                      <td className="px-3 py-2 text-right">
                        <button type="button" className="text-xs text-copper" onClick={() => removeRequest(r.id)}>
                          usuń
                        </button>
                      </td>
                    </tr>
                  )
                })
            )}
          </tbody>
        </table>
      </div>

      {open ? (
        <RequestForm
          people={props.people}
          year={props.year}
          month={props.month}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  )
}

function RequestForm(props: {
  people: Person[]
  year: number
  month: number
  onClose: () => void
}) {
  const first = `${props.year}-${String(props.month).padStart(2, '0')}-01`
  const [personId, setPersonId] = useState(props.people[0]?.id ?? '')
  const [from, setFrom] = useState(first)
  const [to, setTo] = useState(first)
  const [kind, setKind] = useState<Request['kind']>(RequestKind.Off)
  const [strength, setStrength] = useState<Request['strength']>(Strength.Hard)
  const [note, setNote] = useState('')

  return (
    <Modal title="Nowa prośba" onClose={props.onClose}>
      <div className="space-y-3">
        <Field label="Osoba">
          <select className={inputClass} value={personId} onChange={(e) => setPersonId(e.target.value)}>
            {props.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Od">
            <input className={inputClass} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Do">
            <input className={inputClass} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <Field label="Typ">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as Request['kind'])}>
            {Object.entries(KIND_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Siła">
          <select
            className={inputClass}
            value={strength}
            onChange={(e) => setStrength(e.target.value as Request['strength'])}
          >
            <option value={Strength.Hard}>Twarda — musi być</option>
            <option value={Strength.Soft}>Miękka — jeśli wyjdzie</option>
          </select>
        </Field>
        <Field label="Notatka">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btnGhost} onClick={props.onClose}>
            Anuluj
          </button>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              addRequestRange({ personId, from, to, kind, strength, note })
              props.onClose()
            }}
          >
            Dodaj
          </button>
        </div>
      </div>
    </Modal>
  )
}
