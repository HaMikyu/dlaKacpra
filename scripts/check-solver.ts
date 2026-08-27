import { daysInMonth } from '../src/lib/calendar'
import { seedPeople, seedRequests } from '../src/lib/seed'
import { generateSchedule } from '../src/lib/solver'

function run(year: number, month: number, seed: number, verbose = false) {
  const people = seedPeople(year, month)
  const requests = seedRequests(people, year, month)
  const result = generateSchedule({
    year,
    month,
    daySlots: 6,
    nightSlots: 5,
    people,
    requests,
    locked: [],
    options: {
      honorHard: true,
      honorSoft: true,
      balanceWeekends: true,
      balanceNights: true,
      maxConsecutive: 5,
      noise: 0.2,
      seed,
    },
  })
  const errors = result.violations.filter((v) => v.level === 'error')
  const days = daysInMonth(year, month)
  const row = {
    month: `${year}-${month} (${days}d)`,
    seed,
    slots: `${result.stats.slotFilled}/${result.stats.slotTarget}`,
    hard: `${result.stats.hardOk}/${result.stats.hardTotal}`,
    soft: `${result.stats.softOk}/${result.stats.softTotal}`,
    etatOff: result.stats.etatOffTarget,
    errors: errors.length,
    errorSample: verbose ? errors.map((e) => e.message) : undefined,
  }
  return row
}

const rows = [
  run(2026, 8, 42),
  run(2026, 2, 7, true),
  run(2026, 4, 99),
  run(2026, 8, 1234),
]
console.log(JSON.stringify(rows, null, 2))
