import { useMemo, useState } from 'react'
import { monthDays, monthLabel, shiftShort, slotTarget } from '../lib/calendar'
import { downloadCsv, exportCsv } from '../lib/export'
import { lockKey } from '../lib/ids'
import { personTarget } from '../lib/solver'
import {
  clearMonth,
  currentEvaluation,
  cycleCell,
  generate,
  loadDemoTeam,
  setCell,
  toggleLock,
  undoGenerate,
} from '../lib/store'
import type { AppState, Assignment, Person, Request, SolverOptions } from '../lib/types'
import { RequestKind, Shift } from '../lib/types'
import { btnGhost, btnPrimary, Field, Modal } from './ui'

const REQ_DOT: Partial<Record<Request['kind'], string>> = {
  [RequestKind.Off]: '#9a4318',
  [RequestKind.Vacation]: '#9a4318',
  [RequestKind.Sick]: '#9a4318',
  [RequestKind.WantDay]: '#3d6b4f',
  [RequestKind.WantNight]: '#2c3a6b',
  [RequestKind.WantDoba]: '#6b3d55',
}

export function ScheduleView(props: { state: AppState }) {
  const { state } = props
  const days = monthDays(state.year, state.month)
  const [menu, setMenu] = useState<{ personId: string; date: string; x: number; y: number } | null>(null)
  const [genOpen, setGenOpen] = useState(false)
  const evaled = useMemo(() => currentEvaluation(), [state.assignments, state.people, state.requests, state.year, state.month, state.daySlots, state.nightSlots])
  const people = state.people.filter((p) => p.active)
  const target = slotTarget(state.year, state.month, state.daySlots, state.nightSlots)

  const coverage = days.map((day) => {
    const onDay = state.assignments.filter((a) => a.date === day.date)
    return {
      date: day.date,
      dayHave: onDay.filter((a) => a.shift === Shift.Day || a.shift === Shift.Doba).length,
      nightHave: onDay.filter((a) => a.shift === Shift.Night || a.shift === Shift.Doba).length,
    }
  })

  return (
    <div className="flex min-h-full flex-col">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-3xl capitalize">{monthLabel(state.year, state.month)}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {state.daySlots} na dniu · {state.nightSlots} na nocy · {target} stanowisk w miesiącu ·{' '}
            {evaled.stats.slotFilled}/{target} obsadzone
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {people.length === 0 ? (
            <button type="button" className={btnGhost} onClick={loadDemoTeam}>
              Wczytaj przykładowy oddział (30 osób)
            </button>
          ) : null}
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              downloadCsv(
                `grafik-${state.year}-${state.month}.csv`,
                exportCsv(state.year, state.month, state.people, state.assignments),
              )
            }
          >
            CSV
          </button>
          <button type="button" className={btnGhost} onClick={() => window.print()}>
            Drukuj
          </button>
          <button type="button" className={btnGhost} onClick={clearMonth}>
            Wyczyść miesiąc
          </button>
          <button type="button" className={btnGhost} onClick={undoGenerate}>
            Cofnij
          </button>
          <button type="button" className={btnPrimary} onClick={() => setGenOpen(true)}>
            Ułóż grafik
          </button>
        </div>
      </header>

      <div className="mb-3 flex flex-wrap gap-3 text-xs no-print">
        <Legend swatch="bg-day-bg text-day" label="D — dzień" />
        <Legend swatch="bg-night-bg text-night" label="N — noc" />
        <Legend swatch="bg-doba-bg text-doba" label="24 — doba (2 stanowiska)" />
        <span className="text-ink-soft">Klik = zmiana · Shift+klik = kłódka · PPM = menu</span>
      </div>

      {people.length === 0 ? (
        <EmptySchedule />
      ) : (
        <div className="grid-scroll relative overflow-auto rounded-xl border border-rule bg-white">
          <table className="min-w-max border-collapse text-center text-[11px]">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[168px] border-b border-r border-rule bg-paper-2 px-2 py-2 text-left text-xs font-medium">
                  Osoba
                </th>
                {days.map((d) => (
                  <th
                    key={d.date}
                    className={`min-w-[34px] border-b border-rule px-0 py-1 ${d.isWeekend ? 'bg-[#efe8d8]' : 'bg-paper-2'}`}
                  >
                    <div className="font-semibold">{d.day}</div>
                    <div className="text-[10px] font-normal text-ink-soft">{d.label}</div>
                  </th>
                ))}
                <th className="min-w-[44px] border-b border-l border-rule bg-paper-2 px-1 text-[10px]">Σ</th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <PersonRow
                  key={person.id}
                  person={person}
                  days={days}
                  assignments={state.assignments}
                  requests={state.requests}
                  locked={state.locked}
                  year={state.year}
                  month={state.month}
                  onCycle={cycleCell}
                  onMenu={setMenu}
                />
              ))}
              <CoverageRow label={`Dzień /${state.daySlots}`} days={days} values={coverage.map((c) => c.dayHave)} need={state.daySlots} />
              <CoverageRow label={`Noc /${state.nightSlots}`} days={days} values={coverage.map((c) => c.nightHave)} need={state.nightSlots} />
            </tbody>
          </table>
        </div>
      )}

      {people.length > 0 && evaled.violations.filter((v) => v.level === 'error').length > 0 ? (
        <p className="mt-3 text-sm text-copper no-print">
          {evaled.violations.filter((v) => v.level === 'error').length} twardych problemów — szczegóły w Raporcie.
        </p>
      ) : people.length > 0 && evaled.stats.slotFilled === target ? (
        <p className="mt-3 text-sm text-day no-print">Pokrycie pełne. Prośby twarde {evaled.stats.hardOk}/{evaled.stats.hardTotal}.</p>
      ) : null}

      {menu ? (
        <CellMenu
          menu={menu}
          person={people.find((p) => p.id === menu.personId)}
          assignment={state.assignments.find((a) => a.personId === menu.personId && a.date === menu.date)}
          locked={state.locked.includes(lockKey(menu.personId, menu.date))}
          onClose={() => setMenu(null)}
        />
      ) : null}

      {genOpen ? <GenerateModal state={state} onClose={() => setGenOpen(false)} /> : null}
    </div>
  )
}

function Legend(props: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`rounded px-1.5 py-0.5 font-semibold ${props.swatch}`}>Aa</span>
      {props.label}
    </span>
  )
}

function EmptySchedule() {
  return (
    <div className="flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-rule bg-white p-10">
      <p className="font-serif text-2xl">Najpierw zespół, potem grafik.</p>
      <p className="mt-2 max-w-md text-sm text-ink-soft">
        Wczytaj przykładowy 30-osobowy oddział albo dodaj ludzi w zakładce Zespół. Potem Ułóż grafik —
        solver obsadzi 6 dnia i 5 nocy, doby, etaty i prośby.
      </p>
      <button type="button" className={`${btnPrimary} mt-5`} onClick={loadDemoTeam}>
        Wczytaj przykładowy oddział
      </button>
    </div>
  )
}

function PersonRow(props: {
  person: Person
  days: ReturnType<typeof monthDays>
  assignments: Assignment[]
  requests: Request[]
  locked: string[]
  year: number
  month: number
  onCycle: (personId: string, date: string) => void
  onMenu: (m: { personId: string; date: string; x: number; y: number }) => void
}) {
  const mine = props.assignments.filter((a) => a.personId === props.person.id)
  const target = personTarget(props.person, props.year, props.month)
  return (
    <tr>
      <th className="sticky left-0 z-10 border-r border-b border-rule bg-white px-2 py-0 text-left font-medium">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: props.person.color }} />
          <span className="truncate">{props.person.name}</span>
          <span className="ml-auto text-[10px] font-normal text-ink-soft">
            {props.person.employment === 'etat' ? 'E' : 'L'}
            {props.person.canDoba ? '24' : ''}
          </span>
        </div>
      </th>
      {props.days.map((d) => {
        const a = mine.find((x) => x.date === d.date)
        const req = props.requests.find((r) => r.personId === props.person.id && r.date === d.date)
        const locked = props.locked.includes(lockKey(props.person.id, d.date))
        const cls =
          a?.shift === Shift.Day
            ? 'bg-day-bg text-day'
            : a?.shift === Shift.Night
              ? 'bg-night-bg text-night'
              : a?.shift === Shift.Doba
                ? 'bg-doba-bg text-doba'
                : d.isWeekend
                  ? 'bg-[#f7f1e4]'
                  : 'bg-white'
        return (
          <td
            key={d.date}
            className={`relative h-8 cursor-pointer border-b border-rule ${cls}`}
            onClick={(e) => {
              if (e.shiftKey) toggleLock(props.person.id, d.date)
              else props.onCycle(props.person.id, d.date)
            }}
            onContextMenu={(e) => {
              e.preventDefault()
              props.onMenu({ personId: props.person.id, date: d.date, x: e.clientX, y: e.clientY })
            }}
          >
            {a ? shiftShort(a.shift) : ''}
            {req ? (
              <span
                className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full"
                style={{ background: REQ_DOT[req.kind] ?? '#444' }}
              />
            ) : null}
            {locked ? <span className="absolute bottom-0 left-0.5 text-[8px] text-ink-soft">•</span> : null}
          </td>
        )
      })}
      <td className="border-b border-l border-rule bg-paper-2 font-semibold">
        {mine.length}
        {target != null ? <span className="block text-[9px] font-normal text-ink-soft">/{target}</span> : null}
      </td>
    </tr>
  )
}

function CoverageRow(props: {
  label: string
  days: ReturnType<typeof monthDays>
  values: number[]
  need: number
}) {
  return (
    <tr>
      <th className="sticky left-0 z-10 border-r border-t border-rule bg-paper-2 px-2 py-1 text-left text-[10px] font-medium uppercase tracking-wide">
        {props.label}
      </th>
      {props.values.map((v, i) => {
        const ok = v === props.need
        const short = v < props.need
        return (
          <td
            key={props.days[i].date}
            className={`border-t border-rule text-[10px] font-semibold ${short ? 'bg-[#f3d7c8] text-copper' : ok ? 'bg-day-bg text-day' : 'bg-[#f6e7c8]'}`}
          >
            {v}
          </td>
        )
      })}
      <td className="border-t border-l border-rule bg-paper-2" />
    </tr>
  )
}

function CellMenu(props: {
  menu: { personId: string; date: string; x: number; y: number }
  person?: Person
  assignment?: Assignment
  locked: boolean
  onClose: () => void
}) {
  const canDoba = props.person?.canDoba ?? false
  return (
    <>
      <button className="fixed inset-0 z-40 cursor-default" onClick={props.onClose} />
      <div
        className="fixed z-50 min-w-40 rounded-lg border border-rule bg-paper p-1 text-sm"
        style={{ left: props.menu.x, top: props.menu.y }}
      >
        {([Shift.Day, Shift.Night, ...(canDoba ? [Shift.Doba] : [])] as Assignment['shift'][]).map((s) => (
          <button
            key={s}
            type="button"
            className="block w-full rounded px-3 py-1.5 text-left hover:bg-paper-2"
            onClick={() => {
              setCell(props.menu.personId, props.menu.date, s)
              props.onClose()
            }}
          >
            {s === 'day' ? 'Dzień' : s === 'night' ? 'Noc' : 'Doba'}
          </button>
        ))}
        <button
          type="button"
          className="block w-full rounded px-3 py-1.5 text-left hover:bg-paper-2"
          onClick={() => {
            setCell(props.menu.personId, props.menu.date, null)
            props.onClose()
          }}
        >
          Wolne
        </button>
        <button
          type="button"
          className="block w-full rounded px-3 py-1.5 text-left hover:bg-paper-2"
          onClick={() => {
            toggleLock(props.menu.personId, props.menu.date)
            props.onClose()
          }}
        >
          {props.locked ? 'Odblokuj' : 'Zablokuj komórkę'}
        </button>
      </div>
    </>
  )
}

function GenerateModal(props: { state: AppState; onClose: () => void }) {
  const [honorHard, setHonorHard] = useState(true)
  const [honorSoft, setHonorSoft] = useState(true)
  const [balanceWeekends, setBalanceWeekends] = useState(true)
  const [balanceNights, setBalanceNights] = useState(true)
  const [noise, setNoise] = useState(0.35)
  const [busy, setBusy] = useState(false)

  function run() {
    setBusy(true)
    const options: SolverOptions = {
      honorHard,
      honorSoft,
      balanceWeekends,
      balanceNights,
      maxConsecutive: props.state.settings.maxConsecutive,
      noise,
      seed: Math.floor(Math.random() * 1_000_000),
    }
    window.setTimeout(() => {
      generate(options)
      setBusy(false)
      props.onClose()
    }, 40)
  }

  return (
    <Modal title="Ułóż grafik" onClose={props.onClose}>
      <p className="mb-4 text-sm text-ink-soft">
        Solver najpierw sadza twarde prośby i zablokowane komórki, potem etaty do normy, potem luźnych.
        Doba zjada jedno stanowisko dzienne i jedno nocne. Po dobie wymusza wolne.
      </p>
      <div className="space-y-2 text-sm">
        <label className="flex gap-2">
          <input type="checkbox" checked={honorHard} onChange={(e) => setHonorHard(e.target.checked)} />
          Szanuj twarde prośby
        </label>
        <label className="flex gap-2">
          <input type="checkbox" checked={honorSoft} onChange={(e) => setHonorSoft(e.target.checked)} />
          Uwzględniaj miękkie prośby
        </label>
        <label className="flex gap-2">
          <input type="checkbox" checked={balanceWeekends} onChange={(e) => setBalanceWeekends(e.target.checked)} />
          Równaj weekendy
        </label>
        <label className="flex gap-2">
          <input type="checkbox" checked={balanceNights} onChange={(e) => setBalanceNights(e.target.checked)} />
          Równaj noce
        </label>
        <Field label={`Losowość wariantów (${noise.toFixed(2)})`}>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={noise}
            onChange={(e) => setNoise(Number(e.target.value))}
          />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={props.onClose}>
          Anuluj
        </button>
        <button type="button" className={btnPrimary} disabled={busy} onClick={run}>
          {busy ? 'Układam…' : 'Ułóż teraz'}
        </button>
      </div>
    </Modal>
  )
}
