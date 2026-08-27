import { monthDays, shiftShort } from './calendar'
import type { Assignment, Person } from './types'

export function exportCsv(
  year: number,
  month: number,
  people: Person[],
  assignments: Assignment[],
): string {
  const days = monthDays(year, month)
  const header = ['Imię', 'Etat', ...days.map((d) => String(d.day)), 'Dyżury', 'Doby', 'Noce']
  const lines = [header.join(';')]
  for (const person of people.filter((p) => p.active)) {
    const mine = assignments.filter((a) => a.personId === person.id)
    const cells = days.map((d) => {
      const a = mine.find((x) => x.date === d.date)
      return a ? shiftShort(a.shift) : ''
    })
    const duties = mine.length
    const dobas = mine.filter((a) => a.shift === 'doba').length
    const nights = mine.filter((a) => a.shift === 'night' || a.shift === 'doba').length
    lines.push(
      [person.name, person.employment === 'etat' ? 'etat' : 'luz', ...cells, duties, dobas, nights].join(';'),
    )
  }
  return lines.join('\n')
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
