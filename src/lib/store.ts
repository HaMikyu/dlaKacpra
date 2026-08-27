import { useSyncExternalStore } from 'react'
import { addDays, isInMonth } from './calendar'
import { clientId, lockKey, shareCode, uid } from './ids'
import { seedPeople, seedRequests } from './seed'
import { evaluateSchedule, generateSchedule } from './solver'
import { fetchWard, subscribeWard, supabaseConfigured, upsertWard } from './supabase'
import type {
  AppState,
  Assignment,
  PersistedPayload,
  Person,
  Request,
  SolverOptions,
  SolverResult,
} from './types'
import { Shift } from './types'

const STORAGE_KEY = 'dyzurnik.state.v1'

function nowMonth(): { year: number; month: number } {
  const d = new Date()
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

function emptyState(): AppState {
  const { year, month } = nowMonth()
  return {
    wardName: 'Oddział',
    shareCode: shareCode(),
    year,
    month,
    daySlots: 6,
    nightSlots: 5,
    people: [],
    requests: [],
    assignments: [],
    locked: [],
    settings: {
      supabaseUrl: '',
      supabaseKey: '',
      maxConsecutive: 5,
    },
    sync: {
      status: 'offline',
      lastSynced: null,
      error: null,
      clientId: clientId(),
    },
  }
}

function loadState(): AppState {
  const base = emptyState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<AppState>
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings },
      sync: {
        ...base.sync,
        ...parsed.sync,
        clientId: clientId(),
        status: parsed.settings?.supabaseUrl ? 'idle' : 'offline',
      },
    }
  } catch {
    return base
  }
}

let state: AppState = loadState()
const listeners = new Set<() => void>()
let undoSnapshot: Pick<AppState, 'assignments' | 'locked'> | null = null
let pushTimer: number | null = null
let unsubRealtime: (() => void) | null = null
let applyingRemote = false

function emit() {
  for (const listener of listeners) listener()
}

function persist() {
  const { sync, ...rest } = state
  const toSave = {
    ...rest,
    sync: { ...sync, status: sync.status },
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave))
}

function payloadFrom(s: AppState): PersistedPayload {
  return {
    wardName: s.wardName,
    shareCode: s.shareCode,
    year: s.year,
    month: s.month,
    daySlots: s.daySlots,
    nightSlots: s.nightSlots,
    people: s.people,
    requests: s.requests,
    assignments: s.assignments,
    locked: s.locked,
    settings: { maxConsecutive: s.settings.maxConsecutive },
    meta: {
      clientId: s.sync.clientId,
      savedAt: new Date().toISOString(),
    },
  }
}

function applyPayload(payload: PersistedPayload) {
  applyingRemote = true
  state = {
    ...state,
    wardName: payload.wardName,
    shareCode: payload.shareCode,
    year: payload.year,
    month: payload.month,
    daySlots: payload.daySlots,
    nightSlots: payload.nightSlots,
    people: payload.people,
    requests: payload.requests,
    assignments: payload.assignments,
    locked: payload.locked,
    settings: { ...state.settings, maxConsecutive: payload.settings.maxConsecutive },
    sync: {
      ...state.sync,
      status: 'synced',
      lastSynced: payload.meta.savedAt,
      error: null,
    },
  }
  persist()
  emit()
  applyingRemote = false
}

function schedulePush() {
  if (applyingRemote) return
  if (!supabaseConfigured(state.settings.supabaseUrl, state.settings.supabaseKey)) return
  if (pushTimer != null) window.clearTimeout(pushTimer)
  pushTimer = window.setTimeout(() => {
    void pushNow()
  }, 700)
}

async function pushNow() {
  if (!supabaseConfigured(state.settings.supabaseUrl, state.settings.supabaseKey)) return
  try {
    state = { ...state, sync: { ...state.sync, status: 'connecting', error: null } }
    emit()
    await upsertWard(state.settings.supabaseUrl, state.settings.supabaseKey, {
      share_code: state.shareCode,
      name: state.wardName,
      payload: payloadFrom(state),
    })
    state = {
      ...state,
      sync: { ...state.sync, status: 'synced', lastSynced: new Date().toISOString(), error: null },
    }
    persist()
    emit()
  } catch (err) {
    state = {
      ...state,
      sync: {
        ...state.sync,
        status: 'error',
        error: err instanceof Error ? err.message : 'Nie udało się zapisać w Supabase',
      },
    }
    emit()
  }
}

function setState(patch: Partial<AppState> | ((prev: AppState) => AppState)) {
  state = typeof patch === 'function' ? patch(state) : { ...state, ...patch }
  persist()
  emit()
  schedulePush()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getState(): AppState {
  return state
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState)
}

export function loadDemoTeam() {
  const people = seedPeople(state.year, state.month)
  const requests = seedRequests(people, state.year, state.month)
  setState({
    people,
    requests,
    assignments: [],
    locked: [],
    wardName: 'Oddział zachowawczy',
  })
}

export function setWardName(wardName: string) {
  setState({ wardName })
}

export function setMonth(year: number, month: number) {
  setState({ year, month })
}

export function setSlots(daySlots: number, nightSlots: number) {
  setState({ daySlots, nightSlots })
}

export function upsertPerson(person: Person) {
  setState((prev) => {
    const exists = prev.people.some((p) => p.id === person.id)
    return {
      ...prev,
      people: exists ? prev.people.map((p) => (p.id === person.id ? person : p)) : [...prev.people, person],
    }
  })
}

export function removePerson(id: string) {
  setState((prev) => ({
    ...prev,
    people: prev.people.filter((p) => p.id !== id),
    requests: prev.requests.filter((r) => r.personId !== id),
    assignments: prev.assignments.filter((a) => a.personId !== id),
    locked: prev.locked.filter((k) => !k.startsWith(`${id}|`)),
  }))
}

export function addRequestRange(input: Omit<Request, 'id' | 'date'> & { from: string; to: string }) {
  const rows: Request[] = []
  const start = input.from <= input.to ? input.from : input.to
  const end = input.from <= input.to ? input.to : input.from
  let date = start
  while (date <= end) {
    rows.push({
      id: uid(),
      personId: input.personId,
      date,
      kind: input.kind,
      strength: input.strength,
      note: input.note,
    })
    date = addDays(date, 1)
  }
  setState((prev) => ({ ...prev, requests: [...prev.requests, ...rows] }))
}

export function removeRequest(id: string) {
  setState((prev) => ({ ...prev, requests: prev.requests.filter((r) => r.id !== id) }))
}

export function cycleCell(personId: string, date: string) {
  const person = state.people.find((p) => p.id === personId)
  if (!person) return
  const current = state.assignments.find((a) => a.personId === personId && a.date === date)
  const order: Array<Assignment['shift'] | null> = person.canDoba
    ? [Shift.Day, Shift.Night, Shift.Doba, null]
    : [Shift.Day, Shift.Night, null]
  const idx = current ? order.indexOf(current.shift) : -1
  const next = order[(idx + 1) % order.length]
  setState((prev) => {
    const rest = prev.assignments.filter((a) => !(a.personId === personId && a.date === date))
    return {
      ...prev,
      assignments: next ? [...rest, { personId, date, shift: next }] : rest,
    }
  })
}

export function setCell(personId: string, date: string, shift: Assignment['shift'] | null) {
  setState((prev) => {
    const rest = prev.assignments.filter((a) => !(a.personId === personId && a.date === date))
    return {
      ...prev,
      assignments: shift ? [...rest, { personId, date, shift }] : rest,
    }
  })
}

export function toggleLock(personId: string, date: string) {
  const key = lockKey(personId, date)
  setState((prev) => ({
    ...prev,
    locked: prev.locked.includes(key) ? prev.locked.filter((k) => k !== key) : [...prev.locked, key],
  }))
}

export function clearMonth() {
  undoSnapshot = { assignments: state.assignments, locked: state.locked }
  setState((prev) => ({
    ...prev,
    assignments: prev.assignments.filter((a) => !isInMonth(a.date, prev.year, prev.month)),
  }))
}

export function generate(options: SolverOptions) {
  undoSnapshot = { assignments: state.assignments, locked: state.locked }
  const monthAssignments = state.assignments.filter((a) => isInMonth(a.date, state.year, state.month))
  const lockedAssignments = monthAssignments.filter((a) =>
    state.locked.includes(lockKey(a.personId, a.date)),
  )
  const result = generateSchedule({
    year: state.year,
    month: state.month,
    daySlots: state.daySlots,
    nightSlots: state.nightSlots,
    people: state.people,
    requests: state.requests,
    locked: lockedAssignments,
    options,
  })
  setState((prev) => ({
    ...prev,
    assignments: [
      ...prev.assignments.filter((a) => !isInMonth(a.date, prev.year, prev.month)),
      ...result.assignments,
    ],
  }))
}

export function undoGenerate() {
  if (!undoSnapshot) return
  setState({ assignments: undoSnapshot.assignments, locked: undoSnapshot.locked })
  undoSnapshot = null
}

export function currentEvaluation(): SolverResult {
  return evaluateSchedule({
    year: state.year,
    month: state.month,
    daySlots: state.daySlots,
    nightSlots: state.nightSlots,
    people: state.people,
    requests: state.requests,
    assignments: state.assignments.filter((a) => isInMonth(a.date, state.year, state.month)),
  })
}

export function saveSettings(settings: AppState['settings']) {
  setState({
    settings,
    sync: {
      ...state.sync,
      status: supabaseConfigured(settings.supabaseUrl, settings.supabaseKey) ? 'idle' : 'offline',
    },
  })
}

export async function connectAndPush() {
  await pushNow()
  attachRealtime()
}

export async function joinWard(code: string) {
  const trimmed = code.trim().toUpperCase()
  const row = await fetchWard(state.settings.supabaseUrl, state.settings.supabaseKey, trimmed)
  if (!row) throw new Error('Nie ma oddziału o takim kodzie')
  applyPayload(row.payload)
  attachRealtime()
}

export function newShareCode() {
  setState({ shareCode: shareCode() })
}

function attachRealtime() {
  unsubRealtime?.()
  if (!supabaseConfigured(state.settings.supabaseUrl, state.settings.supabaseKey)) return
  unsubRealtime = subscribeWard(
    state.settings.supabaseUrl,
    state.settings.supabaseKey,
    state.shareCode,
    (row) => {
      if (row.payload.meta.clientId === state.sync.clientId) return
      applyPayload(row.payload)
    },
  )
}

if (typeof window !== 'undefined' && supabaseConfigured(state.settings.supabaseUrl, state.settings.supabaseKey)) {
  attachRealtime()
}
