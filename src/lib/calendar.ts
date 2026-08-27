import type { DayInfo } from './types'

const WEEKDAYS = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So']
const MONTHS = [
  'styczeń',
  'luty',
  'marzec',
  'kwiecień',
  'maj',
  'czerwiec',
  'lipiec',
  'sierpień',
  'wrzesień',
  'październik',
  'listopad',
  'grudzień',
]

export function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function monthDays(year: number, month: number): DayInfo[] {
  const n = daysInMonth(year, month)
  const out: DayInfo[] = []
  for (let day = 1; day <= n; day += 1) {
    const weekday = new Date(year, month - 1, day).getDay()
    out.push({
      day,
      date: iso(year, month, day),
      weekday,
      isWeekend: weekday === 0 || weekday === 6,
      label: WEEKDAYS[weekday],
    })
  }
  return out
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`
}

export function shiftLabel(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export function slotTarget(year: number, month: number, daySlots: number, nightSlots: number): number {
  return daysInMonth(year, month) * (daySlots + nightSlots)
}

export function weekdayHours(year: number, month: number): number {
  return monthDays(year, month).filter((d) => d.weekday >= 1 && d.weekday <= 5).length * 8
}

export function suggestedDuties(
  year: number,
  month: number,
  prefersDoba: boolean,
  canDoba: boolean,
): number {
  const hours = weekdayHours(year, month)
  if (prefersDoba || canDoba) return Math.max(6, Math.round(hours / 24))
  return Math.max(10, Math.round(hours / 12))
}

export function dateParts(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

export function addDays(date: string, amount: number): string {
  const { year, month, day } = dateParts(date)
  const next = new Date(year, month - 1, day + amount)
  return iso(next.getFullYear(), next.getMonth() + 1, next.getDate())
}

export function isInMonth(date: string, year: number, month: number): boolean {
  return date.startsWith(`${year}-${pad(month)}-`)
}

export function coversDay(shift: 'day' | 'night' | 'doba'): boolean {
  return shift === 'day' || shift === 'doba'
}

export function coversNight(shift: 'day' | 'night' | 'doba'): boolean {
  return shift === 'night' || shift === 'doba'
}

export function slotsOf(shift: 'day' | 'night' | 'doba'): number {
  return shift === 'doba' ? 2 : 1
}

export function shiftShort(shift: 'day' | 'night' | 'doba'): string {
  if (shift === 'day') return 'D'
  if (shift === 'night') return 'N'
  return '24'
}
