import { addDays, coversDay, coversNight, monthDays, slotsOf, suggestedDuties } from './calendar'
import type {
  Assignment,
  Person,
  Request,
  SolverOptions,
  SolverResult,
  SolverStats,
  Violation,
} from './types'
import { RequestKind, Shift } from './types'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function mapByDate<T extends { date: string }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const list = map.get(item.date)
    if (list) list.push(item)
    else map.set(item.date, [item])
  }
  return map
}

function assignmentKey(personId: string, date: string): string {
  return `${personId}|${date}`
}

function targetFor(person: Person, year: number, month: number): number | null {
  if (person.employment === 'luz') return person.targetDuties
  if (person.targetDuties != null) return person.targetDuties
  return suggestedDuties(year, month, person.prefersDoba, person.canDoba)
}

function requestBlocksWork(kind: Request['kind']): boolean {
  return kind === RequestKind.Off || kind === RequestKind.Vacation || kind === RequestKind.Sick
}

function requestWants(kind: Request['kind']): 'day' | 'night' | 'doba' | null {
  if (kind === RequestKind.WantDay) return Shift.Day
  if (kind === RequestKind.WantNight) return Shift.Night
  if (kind === RequestKind.WantDoba) return Shift.Doba
  return null
}

function kOrder(minK: number, maxK: number, preferredK: number): number[] {
  const seen = new Set<number>()
  const out: number[] = []
  const push = (k: number) => {
    if (k < minK || k > maxK || seen.has(k)) return
    seen.add(k)
    out.push(k)
  }
  push(preferredK)
  for (let d = 1; d <= maxK - minK + 1; d += 1) {
    push(preferredK - d)
    push(preferredK + d)
  }
  return out
}

export function generateSchedule(params: {
  year: number
  month: number
  daySlots: number
  nightSlots: number
  people: Person[]
  requests: Request[]
  locked: Assignment[]
  options: SolverOptions
}): SolverResult {
  const { year, month, daySlots, nightSlots, options } = params
  const people = params.people.filter((p) => p.active)
  const days = monthDays(year, month)
  const rng = mulberry32(options.seed)
  const requestsByDate = mapByDate(params.requests.filter((r) => r.date.startsWith(`${year}-${String(month).padStart(2, '0')}-`)))
  const lockedByDate = mapByDate(params.locked)
  const lockedKeys = new Set(params.locked.map((a) => assignmentKey(a.personId, a.date)))

  const byPerson = new Map<string, Assignment>()
  const duties = new Map<string, number>()
  const nights = new Map<string, number>()
  const weekends = new Map<string, number>()
  const consecutive = new Map<string, number>()

  const peopleById = new Map(people.map((p) => [p.id, p]))

  function getDuty(id: string): number {
    return duties.get(id) ?? 0
  }
  function getNights(id: string): number {
    return nights.get(id) ?? 0
  }
  function getWeekends(id: string): number {
    return weekends.get(id) ?? 0
  }

  function placedOn(personId: string, date: string): Assignment | undefined {
    return byPerson.get(assignmentKey(personId, date))
  }

  function restBlocked(person: Person, date: string, shift: Assignment['shift']): string | null {
    const prev = placedOn(person.id, addDays(date, -1))
    if (prev?.shift === Shift.Doba) return 'odpoczynek po dobie'
    if (prev?.shift === Shift.Night && (shift === Shift.Day || shift === Shift.Doba)) {
      return 'brak przerwy po nocy'
    }
    const next = placedOn(person.id, addDays(date, 1))
    if (shift === Shift.Doba && next) return 'doba wymaga wolnego następnego dnia'
    if ((shift === Shift.Night || shift === Shift.Doba) && next?.shift === Shift.Day) {
      return 'noc nachodzi na dzienną zmianę'
    }
    if ((shift === Shift.Night || shift === Shift.Doba) && next?.shift === Shift.Doba) {
      return 'noc nachodzi na dobę'
    }
    return null
  }

  function streakIfAssigned(personId: string, date: string): number {
    let n = 1
    let cursor = addDays(date, -1)
    while (placedOn(personId, cursor)) {
      n += 1
      cursor = addDays(cursor, -1)
    }
    cursor = addDays(date, 1)
    while (placedOn(personId, cursor)) {
      n += 1
      cursor = addDays(cursor, 1)
    }
    return n
  }

  function requestOn(personId: string, date: string): Request | undefined {
    return requestsByDate.get(date)?.find((r) => r.personId === personId)
  }

  function score(person: Person, date: string, shift: Assignment['shift'], weekend: boolean): number {
    const req = requestOn(person.id, date)
    if (req && requestBlocksWork(req.kind)) {
      if (req.strength === 'hard' && options.honorHard) return -10_000
      if (options.honorSoft) return -90
    }
    if (restBlocked(person, date, shift)) return -10_000
    if (shift === Shift.Doba && !person.canDoba) return -10_000
    if (streakIfAssigned(person.id, date) > options.maxConsecutive) return -8_000

    const tomorrow = requestOn(person.id, addDays(date, 1))
    if (tomorrow && tomorrow.strength === 'hard' && options.honorHard) {
      const wantedTomorrow = requestWants(tomorrow.kind)
      if (wantedTomorrow) {
        if (shift === Shift.Doba) return -10_000
        if (shift === Shift.Night && (wantedTomorrow === Shift.Day || wantedTomorrow === Shift.Doba)) {
          return -10_000
        }
      }
    }

    let s = 0
    const wanted = req ? requestWants(req.kind) : null
    if (wanted) {
      const hit = wanted === shift
      if (req?.strength === 'hard' && options.honorHard) s += hit ? 240 : -160
      else if (options.honorSoft) s += hit ? 70 : -35
    }

    const target = targetFor(person, year, month)
    if (target != null) {
      const remainingDays = Math.max(1, days.filter((d) => d.date >= date).length)
      const remaining = target - getDuty(person.id)
      s += remaining * 9
      s += (remaining / remainingDays) * 45
      if (remaining <= 0) s -= 110
      if (remaining < -1) s -= 80
    } else {
      s -= getDuty(person.id) * 4
    }

    if (shift === Shift.Doba && person.prefersDoba) s += 42
    if (shift === Shift.Doba && !person.prefersDoba && person.employment === 'luz') s -= 8
    if (shift === Shift.Night && person.prefersDoba) s -= 6

    if (options.balanceNights && (shift === Shift.Night || shift === Shift.Doba)) {
      const avgNight =
        people.reduce((sum, p) => sum + getNights(p.id), 0) / Math.max(1, people.length)
      s -= (getNights(person.id) - avgNight) * 18
    }
    if (options.balanceWeekends && weekend) {
      const avgW =
        people.reduce((sum, p) => sum + getWeekends(p.id), 0) / Math.max(1, people.length)
      s -= (getWeekends(person.id) - avgW) * 22
    }

    const streak = consecutive.get(person.id) ?? 0
    if (streak >= options.maxConsecutive - 1) s -= 70
    if (streak >= 3) s -= 18

    s += (rng() - 0.5) * options.noise * 40
    return s
  }

  function canTake(person: Person, date: string, shift: Assignment['shift'], weekend: boolean): boolean {
    if (shift === Shift.Doba && !person.canDoba) return false
    return score(person, date, shift, weekend) > -5000
  }

  function commit(a: Assignment, weekend: boolean) {
    const person = peopleById.get(a.personId)
    if (person && a.shift === Shift.Doba && !person.canDoba) return
    byPerson.set(assignmentKey(a.personId, a.date), a)
    duties.set(a.personId, getDuty(a.personId) + 1)
    if (a.shift === Shift.Night || a.shift === Shift.Doba) {
      nights.set(a.personId, getNights(a.personId) + 1)
    }
    if (weekend) weekends.set(a.personId, getWeekends(a.personId) + 1)
    const prev = placedOn(a.personId, addDays(a.date, -1))
    consecutive.set(a.personId, prev ? (consecutive.get(a.personId) ?? 0) + 1 : 1)
  }

  function uncommit(a: Assignment, weekend: boolean) {
    byPerson.delete(assignmentKey(a.personId, a.date))
    duties.set(a.personId, getDuty(a.personId) - 1)
    if (a.shift === Shift.Night || a.shift === Shift.Doba) {
      nights.set(a.personId, getNights(a.personId) - 1)
    }
    if (weekend) weekends.set(a.personId, getWeekends(a.personId) - 1)
    const prev = placedOn(a.personId, addDays(a.date, -1))
    consecutive.set(a.personId, prev ? 1 : 0)
  }

  for (const day of days) {
    const lockedToday = (lockedByDate.get(day.date) ?? []).filter((a) => peopleById.has(a.personId))
    for (const a of lockedToday) commit(a, day.isWeekend)
  }

  for (const day of days) {
    const lockedToday = (lockedByDate.get(day.date) ?? []).filter((a) => peopleById.has(a.personId))
    const used = new Set(lockedToday.map((a) => a.personId))
    let needDay = daySlots - lockedToday.filter((a) => coversDay(a.shift)).length
    let needNight = nightSlots - lockedToday.filter((a) => coversNight(a.shift)).length

    const hardWants = (requestsByDate.get(day.date) ?? []).filter(
      (r) => r.strength === 'hard' && options.honorHard && requestWants(r.kind),
    )
    for (const req of hardWants) {
      const person = peopleById.get(req.personId)
      const wanted = requestWants(req.kind)
      if (!person || !wanted || used.has(person.id) || placedOn(person.id, day.date)) continue
      if (wanted === Shift.Doba && (needDay < 1 || needNight < 1)) continue
      if (wanted === Shift.Day && needDay < 1) continue
      if (wanted === Shift.Night && needNight < 1) continue
      if (!canTake(person, day.date, wanted, day.isWeekend)) continue
      commit({ personId: person.id, date: day.date, shift: wanted }, day.isWeekend)
      used.add(person.id)
      if (coversDay(wanted)) needDay -= 1
      if (coversNight(wanted)) needNight -= 1
    }

    const available = people.filter((p) => !used.has(p.id) && !placedOn(p.id, day.date))

    const fillRemaining = (dNeed: number, nNeed: number) => {
      const dobaCapable = available.filter((p) => p.canDoba && canTake(p, day.date, Shift.Doba, day.isWeekend))
      const remainingDays = Math.max(1, days.filter((d) => d.date >= day.date).length)
      let demand = 0
      for (const p of dobaCapable.filter((x) => x.prefersDoba)) {
        const t = targetFor(p, year, month) ?? 7
        demand += Math.max(0, t - getDuty(p.id))
      }
      const minK = Math.max(0, Math.max(0, dNeed) + Math.max(0, nNeed) - available.length)
      const maxK = Math.min(Math.max(0, dNeed), Math.max(0, nNeed), dobaCapable.length)
      const preferredK = Math.min(maxK, Math.max(minK, Math.round(demand / remainingDays)))

      const ks = kOrder(minK, maxK, preferredK)
      for (const k of ks) {
        const picked: Assignment[] = []
        const localUsed = new Set<string>()
        const rankedDoba = [...dobaCapable].sort(
          (a, b) =>
            score(b, day.date, Shift.Doba, day.isWeekend) - score(a, day.date, Shift.Doba, day.isWeekend),
        )
        for (const p of rankedDoba) {
          if (picked.length >= k) break
          if (localUsed.has(p.id)) continue
          if (score(p, day.date, Shift.Doba, day.isWeekend) < -5000) continue
          localUsed.add(p.id)
          picked.push({ personId: p.id, date: day.date, shift: Shift.Doba })
        }
        if (picked.length < k) continue

        const dayNeedLocal = dNeed - k
        const rankedDay = available
          .filter((p) => !localUsed.has(p.id))
          .sort(
            (a, b) =>
              score(b, day.date, Shift.Day, day.isWeekend) - score(a, day.date, Shift.Day, day.isWeekend),
          )
        const daysPicked: Assignment[] = []
        for (const p of rankedDay) {
          if (daysPicked.length >= dayNeedLocal) break
          if (score(p, day.date, Shift.Day, day.isWeekend) < -5000) continue
          daysPicked.push({ personId: p.id, date: day.date, shift: Shift.Day })
          localUsed.add(p.id)
        }
        if (daysPicked.length < dayNeedLocal) continue

        const nightNeedLocal = nNeed - k
        const rankedNight = available
          .filter((p) => !localUsed.has(p.id))
          .sort(
            (a, b) =>
              score(b, day.date, Shift.Night, day.isWeekend) - score(a, day.date, Shift.Night, day.isWeekend),
          )
        const nightsPicked: Assignment[] = []
        for (const p of rankedNight) {
          if (nightsPicked.length >= nightNeedLocal) break
          if (score(p, day.date, Shift.Night, day.isWeekend) < -5000) continue
          nightsPicked.push({ personId: p.id, date: day.date, shift: Shift.Night })
          localUsed.add(p.id)
        }
        if (nightsPicked.length < nightNeedLocal) continue

        return [...picked, ...daysPicked, ...nightsPicked]
      }

      const greedy: Assignment[] = []
      const greedyUsed = new Set<string>()
      let dLeft = dNeed
      let nLeft = nNeed
      const candidates = [...available]
      while (dLeft > 0 || nLeft > 0) {
        let best: { person: Person; shift: Assignment['shift']; s: number } | null = null
        for (const p of candidates) {
          if (greedyUsed.has(p.id)) continue
          const optionsHere: Assignment['shift'][] = []
          if (dLeft > 0 && nLeft > 0 && p.canDoba) optionsHere.push(Shift.Doba)
          if (dLeft > 0) optionsHere.push(Shift.Day)
          if (nLeft > 0) optionsHere.push(Shift.Night)
          for (const shift of optionsHere) {
            const s = score(p, day.date, shift, day.isWeekend)
            if (s < -5000) continue
            if (!best || s > best.s) best = { person: p, shift, s }
          }
        }
        if (!best) break
        greedyUsed.add(best.person.id)
        greedy.push({ personId: best.person.id, date: day.date, shift: best.shift })
        if (best.shift === Shift.Doba) {
          dLeft -= 1
          nLeft -= 1
        } else if (best.shift === Shift.Day) dLeft -= 1
        else nLeft -= 1
      }
      return greedy
    }

    if (needDay > 0 || needNight > 0) {
      const filled = fillRemaining(Math.max(0, needDay), Math.max(0, needNight))
      for (const a of filled) {
        commit(a, day.isWeekend)
        used.add(a.personId)
        if (coversDay(a.shift)) needDay -= 1
        if (coversNight(a.shift)) needNight -= 1
      }
    }
  }

  function repairRestConflicts() {
    for (const a of [...byPerson.values()]) {
      if (lockedKeys.has(assignmentKey(a.personId, a.date))) continue
      const person = peopleById.get(a.personId)
      if (!person) continue
      const day = days.find((d) => d.date === a.date)
      if (!day) continue
      if (restBlocked(person, a.date, a.shift)) uncommit(a, day.isWeekend)
    }
  }

  function fillHoles() {
    for (const day of days) {
      const onDay = [...byPerson.values()].filter((a) => a.date === day.date)
      let needDay = daySlots - onDay.filter((a) => coversDay(a.shift)).length
      let needNight = nightSlots - onDay.filter((a) => coversNight(a.shift)).length
      if (needDay <= 0 && needNight <= 0) continue
      const idle = people.filter((p) => !placedOn(p.id, day.date))
      while (needDay > 0 || needNight > 0) {
        let best: { person: Person; shift: Assignment['shift']; s: number } | null = null
        for (const p of idle) {
          if (placedOn(p.id, day.date)) continue
          const optionsHere: Assignment['shift'][] = []
          if (needDay > 0 && needNight > 0 && p.canDoba) optionsHere.push(Shift.Doba)
          if (needDay > 0) optionsHere.push(Shift.Day)
          if (needNight > 0) optionsHere.push(Shift.Night)
          for (const shift of optionsHere) {
            if (!canTake(p, day.date, shift, day.isWeekend)) continue
            const s = score(p, day.date, shift, day.isWeekend)
            if (!best || s > best.s) best = { person: p, shift, s }
          }
        }
        if (!best) break
        commit({ personId: best.person.id, date: day.date, shift: best.shift }, day.isWeekend)
        if (coversDay(best.shift)) needDay -= 1
        if (coversNight(best.shift)) needNight -= 1
      }
    }
  }

  function improve() {
    for (let i = 0; i < 900; i += 1) {
      const list = [...byPerson.values()]
      const day = days[Math.floor(rng() * days.length)]
      const onDay = list.filter((a) => a.date === day.date && !lockedKeys.has(assignmentKey(a.personId, a.date)))
      if (onDay.length < 1) continue
      const a = onDay[Math.floor(rng() * onDay.length)]
      const personA = peopleById.get(a.personId)
      if (!personA) continue

      const idle = people.filter((p) => !placedOn(p.id, day.date))
      if (idle.length === 0) continue
      const personB = idle[Math.floor(rng() * idle.length)]
      if (a.shift === Shift.Doba && !personB.canDoba) continue
      if (!canTake(personB, day.date, a.shift, day.isWeekend)) continue
      const scoreA = score(personA, day.date, a.shift, day.isWeekend)
      const scoreB = score(personB, day.date, a.shift, day.isWeekend)
      const aTarget = targetFor(personA, year, month)
      const bTarget = targetFor(personB, year, month)
      const aOver = aTarget != null ? getDuty(personA.id) - aTarget : getDuty(personA.id) - 8
      const bUnder = bTarget != null ? bTarget - getDuty(personB.id) : 4 - getDuty(personB.id)
      const should = scoreB > scoreA + 8 || (aOver > 1 && bUnder > 0)
      if (!should) continue
      uncommit(a, day.isWeekend)
      if (!canTake(personB, day.date, a.shift, day.isWeekend)) {
        commit(a, day.isWeekend)
        continue
      }
      commit({ personId: personB.id, date: day.date, shift: a.shift }, day.isWeekend)
    }
  }

  improve()
  repairRestConflicts()
  fillHoles()

  const finalAssignments = [...byPerson.values()]
  return evaluateSchedule({
    year,
    month,
    daySlots,
    nightSlots,
    people,
    requests: params.requests,
    assignments: finalAssignments,
  })
}

export function evaluateSchedule(params: {
  year: number
  month: number
  daySlots: number
  nightSlots: number
  people: Person[]
  requests: Request[]
  assignments: Assignment[]
}): SolverResult {
  const { year, month, daySlots, nightSlots } = params
  const people = params.people.filter((p) => p.active)
  const days = monthDays(year, month)
  const byKey = new Map(params.assignments.map((a) => [assignmentKey(a.personId, a.date), a]))
  const violations: Violation[] = []
  const dayCoverage: SolverStats['dayCoverage'] = []
  const nightCoverage: SolverStats['nightCoverage'] = []

  let slotFilled = 0
  for (const day of days) {
    const onDay = params.assignments.filter((a) => a.date === day.date)
    const haveDay = onDay.filter((a) => coversDay(a.shift)).length
    const haveNight = onDay.filter((a) => coversNight(a.shift)).length
    slotFilled += onDay.reduce((sum, a) => sum + slotsOf(a.shift), 0)
    dayCoverage.push({ date: day.date, have: haveDay, need: daySlots })
    nightCoverage.push({ date: day.date, have: haveNight, need: nightSlots })
    if (haveDay < daySlots) {
      violations.push({
        level: 'error',
        date: day.date,
        message: `${day.day}: brakuje ${daySlots - haveDay} na dniu (${haveDay}/${daySlots})`,
      })
    }
    if (haveNight < nightSlots) {
      violations.push({
        level: 'error',
        date: day.date,
        message: `${day.day}: brakuje ${nightSlots - haveNight} na nocy (${haveNight}/${nightSlots})`,
      })
    }
    if (haveDay > daySlots) {
      violations.push({
        level: 'warn',
        date: day.date,
        message: `${day.day}: nadkomplet na dniu (${haveDay}/${daySlots})`,
      })
    }
    if (haveNight > nightSlots) {
      violations.push({
        level: 'warn',
        date: day.date,
        message: `${day.day}: nadkomplet na nocy (${haveNight}/${nightSlots})`,
      })
    }

    const seen = new Set<string>()
    for (const a of onDay) {
      if (seen.has(a.personId)) {
        violations.push({
          level: 'error',
          date: day.date,
          personId: a.personId,
          message: 'podwójny wpis tego samego dnia',
        })
      }
      seen.add(a.personId)
      const person = people.find((p) => p.id === a.personId)
      if (person && a.shift === Shift.Doba && !person.canDoba) {
        violations.push({
          level: 'error',
          date: day.date,
          personId: a.personId,
          message: `${person.name} ma dobę, a nie jest zaznaczony do dób`,
        })
      }
      const prev = byKey.get(assignmentKey(a.personId, addDays(day.date, -1)))
      if (prev?.shift === Shift.Doba) {
        violations.push({
          level: 'error',
          date: day.date,
          personId: a.personId,
          message: `${person?.name ?? 'osoba'} pracuje dzień po dobie`,
        })
      }
      if (prev?.shift === Shift.Night && (a.shift === Shift.Day || a.shift === Shift.Doba)) {
        violations.push({
          level: 'error',
          date: day.date,
          personId: a.personId,
          message: `${person?.name ?? 'osoba'} nie ma przerwy po nocy`,
        })
      }
    }
  }

  const monthRequests = params.requests.filter((r) => r.date.startsWith(`${year}-${String(month).padStart(2, '0')}-`))
  let hardOk = 0
  let hardTotal = 0
  let softOk = 0
  let softTotal = 0
  for (const req of monthRequests) {
    const a = byKey.get(assignmentKey(req.personId, req.date))
    const person = people.find((p) => p.id === req.personId)
    if (!person?.active) continue
    const ok =
      requestBlocksWork(req.kind) ? !a : requestWants(req.kind) != null && a?.shift === requestWants(req.kind)
    if (req.strength === 'hard') {
      hardTotal += 1
      if (ok) hardOk += 1
      else {
        violations.push({
          level: 'error',
          date: req.date,
          personId: req.personId,
          message: `twarda prośba: ${person.name} (${labelKind(req.kind)})`,
        })
      }
    } else {
      softTotal += 1
      if (ok) softOk += 1
      else {
        violations.push({
          level: 'warn',
          date: req.date,
          personId: req.personId,
          message: `miękka prośba: ${person.name} (${labelKind(req.kind)})`,
        })
      }
    }
  }

  let etatOffTarget = 0
  for (const person of people) {
    const target = targetFor(person, year, month)
    if (target == null || person.employment !== 'etat') continue
    const have = params.assignments.filter((a) => a.personId === person.id).length
    if (Math.abs(have - target) > 1) {
      etatOffTarget += 1
      violations.push({
        level: 'warn',
        personId: person.id,
        message: `${person.name}: ${have} dyżurów, etat celuje w ${target}`,
      })
    }
  }

  const stats: SolverStats = {
    days: days.length,
    slotTarget: days.length * (daySlots + nightSlots),
    slotFilled,
    dayCoverage,
    nightCoverage,
    hardOk,
    hardTotal,
    softOk,
    softTotal,
    etatOffTarget,
  }

  return { assignments: params.assignments, violations, stats }
}

function labelKind(kind: Request['kind']): string {
  if (kind === RequestKind.Off) return 'wolne'
  if (kind === RequestKind.WantDay) return 'chce dzień'
  if (kind === RequestKind.WantNight) return 'chce noc'
  if (kind === RequestKind.WantDoba) return 'chce dobę'
  if (kind === RequestKind.Vacation) return 'urlop'
  return 'L4'
}

export { targetFor as personTarget }
