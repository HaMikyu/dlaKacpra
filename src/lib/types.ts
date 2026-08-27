export const Employment = {
  Etat: 'etat',
  Luz: 'luz',
} as const
export type Employment = (typeof Employment)[keyof typeof Employment]

export const Shift = {
  Day: 'day',
  Night: 'night',
  Doba: 'doba',
} as const
export type Shift = (typeof Shift)[keyof typeof Shift]

export const RequestKind = {
  Off: 'off',
  WantDay: 'want_day',
  WantNight: 'want_night',
  WantDoba: 'want_doba',
  Vacation: 'vacation',
  Sick: 'sick',
} as const
export type RequestKind = (typeof RequestKind)[keyof typeof RequestKind]

export const Strength = {
  Hard: 'hard',
  Soft: 'soft',
} as const
export type Strength = (typeof Strength)[keyof typeof Strength]

export type Person = {
  id: string
  name: string
  employment: Employment
  canDoba: boolean
  prefersDoba: boolean
  targetDuties: number | null
  color: string
  active: boolean
  notes: string
}

export type Request = {
  id: string
  personId: string
  date: string
  kind: RequestKind
  strength: Strength
  note: string
}

export type Assignment = {
  personId: string
  date: string
  shift: Shift
}

export type SolverOptions = {
  honorHard: boolean
  honorSoft: boolean
  balanceWeekends: boolean
  balanceNights: boolean
  maxConsecutive: number
  noise: number
  seed: number
}

export type Violation = {
  level: 'error' | 'warn'
  date?: string
  personId?: string
  message: string
}

export type SolverStats = {
  days: number
  slotTarget: number
  slotFilled: number
  dayCoverage: { date: string; have: number; need: number }[]
  nightCoverage: { date: string; have: number; need: number }[]
  hardOk: number
  hardTotal: number
  softOk: number
  softTotal: number
  etatOffTarget: number
}

export type SolverResult = {
  assignments: Assignment[]
  violations: Violation[]
  stats: SolverStats
}

export type DayInfo = {
  day: number
  date: string
  weekday: number
  isWeekend: boolean
  label: string
}

export type SyncStatus = 'idle' | 'connecting' | 'synced' | 'offline' | 'error'

export type AppSettings = {
  supabaseUrl: string
  supabaseKey: string
  maxConsecutive: number
}

export type AppState = {
  wardName: string
  shareCode: string
  year: number
  month: number
  daySlots: number
  nightSlots: number
  people: Person[]
  requests: Request[]
  assignments: Assignment[]
  locked: string[]
  settings: AppSettings
  sync: {
    status: SyncStatus
    lastSynced: string | null
    error: string | null
    clientId: string
  }
}

export type PersistedPayload = {
  wardName: string
  shareCode: string
  year: number
  month: number
  daySlots: number
  nightSlots: number
  people: Person[]
  requests: Request[]
  assignments: Assignment[]
  locked: string[]
  settings: Pick<AppSettings, 'maxConsecutive'>
  meta: {
    clientId: string
    savedAt: string
  }
}
