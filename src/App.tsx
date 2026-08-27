import { useState } from 'react'
import { CalendarDays, ClipboardList, Settings, Users, LayoutGrid } from 'lucide-react'
import { ReportView } from './components/ReportView'
import { RequestsView } from './components/RequestsView'
import { ScheduleView } from './components/ScheduleView'
import { SettingsView } from './components/SettingsView'
import { TeamView } from './components/TeamView'
import { monthLabel, shiftLabel, slotTarget } from './lib/calendar'
import { setMonth, useAppState } from './lib/store'

const VIEWS = [
  { id: 'grafik', label: 'Grafik', icon: LayoutGrid },
  { id: 'zespol', label: 'Zespół', icon: Users },
  { id: 'prosby', label: 'Prośby', icon: ClipboardList },
  { id: 'raport', label: 'Raport', icon: CalendarDays },
  { id: 'ustawienia', label: 'Ustawienia', icon: Settings },
] as const

type ViewId = (typeof VIEWS)[number]['id']

export default function App() {
  const state = useAppState()
  const [view, setView] = useState<ViewId>('grafik')
  const slots = slotTarget(state.year, state.month, state.daySlots, state.nightSlots)
  const prev = shiftLabel(state.year, state.month, -1)
  const next = shiftLabel(state.year, state.month, 1)

  return (
    <div className="flex min-h-svh bg-paper text-ink">
      <aside className="no-print flex w-[240px] shrink-0 flex-col border-r border-rule bg-ink text-paper">
        <div className="px-5 pb-2 pt-6">
          <div className="font-serif text-2xl leading-none tracking-tight">Dyżurnik</div>
          <div className="mt-2 text-[11px] uppercase tracking-[0.16em] text-paper/55">
            grafik 11 stanowisk
          </div>
        </div>
        <div className="mx-4 mt-4 rounded-lg border border-white/10 bg-white/5 px-3 py-3">
          <div className="text-xs text-paper/60">Oddział</div>
          <div className="truncate font-medium">{state.wardName}</div>
          <div className="mt-3 flex items-center justify-between">
            <button type="button" className="text-paper/70 hover:text-paper" onClick={() => setMonth(prev.year, prev.month)}>
              ←
            </button>
            <span className="text-sm capitalize">{monthLabel(state.year, state.month)}</span>
            <button type="button" className="text-paper/70 hover:text-paper" onClick={() => setMonth(next.year, next.month)}>
              →
            </button>
          </div>
          <div className="mt-2 text-[11px] text-paper/55">
            {state.daySlots} dzień · {state.nightSlots} noc · {slots} / msc
          </div>
        </div>
        <nav className="mt-6 flex flex-1 flex-col gap-0.5 px-3">
          {VIEWS.map((item) => {
            const Icon = item.icon
            const active = view === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${active ? 'bg-copper text-white' : 'text-paper/75 hover:bg-white/8 hover:text-paper'}`}
              >
                <Icon size={16} />
                {item.label}
              </button>
            )
          })}
        </nav>
        <div className="px-5 py-4 text-[11px] text-paper/45">
          sync: {state.sync.status}
          {state.sync.lastSynced ? <div>ost. {state.sync.lastSynced.slice(11, 16)}</div> : null}
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6">
        {view === 'grafik' ? <ScheduleView state={state} /> : null}
        {view === 'zespol' ? <TeamView people={state.people} /> : null}
        {view === 'prosby' ? (
          <RequestsView year={state.year} month={state.month} people={state.people} requests={state.requests} />
        ) : null}
        {view === 'raport' ? <ReportView state={state} /> : null}
        {view === 'ustawienia' ? <SettingsView state={state} /> : null}
      </main>
    </div>
  )
}
