import { useMemo } from 'react'
import { monthLabel, slotsOf } from '../lib/calendar'
import { personTarget as targetOf } from '../lib/solver'
import { currentEvaluation } from '../lib/store'
import type { AppState } from '../lib/types'

export function ReportView(props: { state: AppState }) {
  const { state } = props
  const evaled = useMemo(
    () => currentEvaluation(),
    [state.assignments, state.people, state.requests, state.year, state.month, state.daySlots, state.nightSlots],
  )
  const people = state.people.filter((p) => p.active)

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl">Raport · {monthLabel(state.year, state.month)}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Pokrycie, etaty i prośby — to jest ten moment, w którym oddziałowa zwykle jeszcze trzy godziny
          przesuwa magnesy.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Stanowiska" value={`${evaled.stats.slotFilled}/${evaled.stats.slotTarget}`} />
        <Stat label="Twarde prośby" value={`${evaled.stats.hardOk}/${evaled.stats.hardTotal}`} />
        <Stat label="Miękkie prośby" value={`${evaled.stats.softOk}/${evaled.stats.softTotal}`} />
        <Stat label="Etaty poza ±1" value={String(evaled.stats.etatOffTarget)} />
      </div>

      <section className="rounded-xl border border-rule bg-white p-4">
        <h2 className="mb-3 font-serif text-xl">Dyżury osób</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="py-1 font-medium">Osoba</th>
              <th className="py-1 font-medium">Forma</th>
              <th className="py-1 font-medium">Dyżury</th>
              <th className="py-1 font-medium">Cel</th>
              <th className="py-1 font-medium">Doby</th>
              <th className="py-1 font-medium">Stanowiska</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const mine = state.assignments.filter((a) => a.personId === p.id)
              const target = targetOf(p, state.year, state.month)
              return (
                <tr key={p.id} className="border-t border-rule">
                  <td className="py-1.5">{p.name}</td>
                  <td className="py-1.5">{p.employment === 'etat' ? 'etat' : 'luz'}</td>
                  <td className="py-1.5 font-medium">{mine.length}</td>
                  <td className="py-1.5 text-ink-soft">{target ?? '—'}</td>
                  <td className="py-1.5">{mine.filter((a) => a.shift === 'doba').length}</td>
                  <td className="py-1.5">{mine.reduce((s, a) => s + slotsOf(a.shift), 0)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-rule bg-white p-4">
        <h2 className="mb-3 font-serif text-xl">Konflikty</h2>
        {evaled.violations.length === 0 ? (
          <p className="text-sm text-day">Czysto. Można iść do oddziałowej.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {evaled.violations.slice(0, 80).map((v, i) => (
              <li key={`${v.message}-${i}`} className={v.level === 'error' ? 'text-copper' : 'text-ink-soft'}>
                {v.level === 'error' ? 'Błąd' : 'Uwaga'} — {v.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Stat(props: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-rule bg-white p-4">
      <div className="text-xs uppercase tracking-wide text-ink-soft">{props.label}</div>
      <div className="mt-1 font-serif text-3xl">{props.value}</div>
    </div>
  )
}
