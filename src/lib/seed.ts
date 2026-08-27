import { suggestedDuties } from './calendar'
import { uid } from './ids'
import type { Person, Request } from './types'
import { Employment, RequestKind, Strength } from './types'

const PALETTE = [
  '#3d6b4f',
  '#2c3a6b',
  '#6b3d55',
  '#7a5c2e',
  '#3d5a6b',
  '#5c3d6b',
  '#2e6b5c',
  '#6b4a3d',
  '#4a5c3d',
  '#3d4a6b',
]

const TEAM: Array<{
  name: string
  employment: Person['employment']
  canDoba: boolean
  prefersDoba: boolean
}> = [
  { name: 'Anna Kowalska', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Marta Nowak', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Katarzyna Wiśniewska', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Magdalena Wójcik', employment: Employment.Etat, canDoba: true, prefersDoba: false },
  { name: 'Agnieszka Kamińska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Paulina Lewandowska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Joanna Zielińska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Natalia Szymańska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Ewa Woźniak', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Monika Dąbrowska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Karolina Kozłowska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Aleksandra Jankowska', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Patrycja Mazur', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Weronika Krawczyk', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Justyna Piotrowska', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Tomasz Grabowski', employment: Employment.Etat, canDoba: true, prefersDoba: true },
  { name: 'Piotr Pawlak', employment: Employment.Etat, canDoba: true, prefersDoba: false },
  { name: 'Michał Michalski', employment: Employment.Etat, canDoba: false, prefersDoba: false },
  { name: 'Krzysztof Król', employment: Employment.Luz, canDoba: true, prefersDoba: true },
  { name: 'Paweł Wieczorek', employment: Employment.Luz, canDoba: true, prefersDoba: false },
  { name: 'Marcin Adamczyk', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Łukasz Dudek', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Jakub Pawłowski', employment: Employment.Luz, canDoba: true, prefersDoba: true },
  { name: 'Adam Walczak', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Kamil Sikora', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Małgorzata Baran', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Beata Rutkowska', employment: Employment.Luz, canDoba: true, prefersDoba: false },
  { name: 'Iwona Ostrowska', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Sylwia Tomaszewska', employment: Employment.Luz, canDoba: false, prefersDoba: false },
  { name: 'Kinga Zalewska', employment: Employment.Luz, canDoba: true, prefersDoba: true },
]

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function seedPeople(year: number, month: number): Person[] {
  return TEAM.map((row, index) => ({
    id: uid(),
    name: row.name,
    employment: row.employment,
    canDoba: row.canDoba,
    prefersDoba: row.prefersDoba,
    targetDuties:
      row.employment === Employment.Etat
        ? suggestedDuties(year, month, row.prefersDoba, row.canDoba)
        : null,
    color: PALETTE[index % PALETTE.length],
    active: true,
    notes: '',
  }))
}

export function seedRequests(people: Person[], year: number, month: number): Request[] {
  const days = new Date(year, month, 0).getDate()
  const pick = (i: number) => people[i]
  const out: Request[] = []

  const add = (
    person: Person | undefined,
    day: number,
    kind: Request['kind'],
    strength: Request['strength'],
    note = '',
  ) => {
    if (!person || day < 1 || day > days) return
    out.push({
      id: uid(),
      personId: person.id,
      date: iso(year, month, day),
      kind,
      strength,
      note,
    })
  }

  const range = (person: Person | undefined, from: number, to: number, kind: Request['kind']) => {
    for (let d = from; d <= to; d += 1) add(person, d, kind, Strength.Hard)
  }

  range(pick(0), 3, 5, RequestKind.Vacation)
  range(pick(4), 12, 18, RequestKind.Vacation)
  range(pick(10), 1, 2, RequestKind.Sick)

  add(pick(1), 7, RequestKind.WantDoba, Strength.Hard, 'dziecko — tylko doba')
  add(pick(1), 14, RequestKind.WantDoba, Strength.Soft)
  add(pick(1), 21, RequestKind.Off, Strength.Hard)
  add(pick(2), 8, RequestKind.Off, Strength.Hard)
  add(pick(2), 9, RequestKind.Off, Strength.Hard)
  add(pick(3), 20, RequestKind.WantDay, Strength.Soft)
  add(pick(5), 11, RequestKind.WantNight, Strength.Soft)
  add(pick(6), 26, RequestKind.Off, Strength.Hard)
  add(pick(8), 4, RequestKind.WantDoba, Strength.Soft)
  add(pick(8), 16, RequestKind.WantDoba, Strength.Hard)
  add(pick(11), 10, RequestKind.Off, Strength.Soft)
  add(pick(15), 6, RequestKind.WantDoba, Strength.Hard)
  add(pick(15), 27, RequestKind.Off, Strength.Hard)
  add(pick(16), 13, RequestKind.WantNight, Strength.Soft)
  add(pick(18), 2, RequestKind.WantDoba, Strength.Soft)
  add(pick(19), 19, RequestKind.Off, Strength.Soft)
  add(pick(22), 15, RequestKind.WantDoba, Strength.Soft)
  add(pick(25), 22, RequestKind.Off, Strength.Hard)
  add(pick(29), 28, RequestKind.WantDay, Strength.Soft)

  for (const person of [pick(7), pick(12), pick(17)]) {
    add(person, 1, RequestKind.Off, Strength.Soft, 'po poprzednim miesiącu')
  }

  return out
}

export const COLORS = PALETTE
