import { NOW, consultations as engineConsultations, dayKey, plans, sessions as engineSessions } from './engine'
import { DOCTOR } from './clinical'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = 86400000

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

const myConsultations = (days, appointments) => {
  const end = startOfDay(NOW)
  const start = new Date(end.getTime() - (days - 1) * DAY)
  const source = appointments
    ? appointments
        .filter((a) => a.type === 'Consultation' || a.type === 'Follow-up')
        .map((a) => ({ ...a, doctor: a.practitioner }))
    : engineConsultations
  return {
    start,
    end,
    rows: source.filter(
      (c) =>
        c.doctor === DOCTOR.name &&
        c.status !== 'Cancelled' &&
        c.date >= start &&
        c.date <= NOW
    ),
  }
}

/** Consultations the doctor recorded, one value per day. */
export function consultationsPerDay(days = 28, appointments) {
  const { start, rows } = myConsultations(days, appointments)
  const buckets = new Map()
  for (let i = 0; i < days; i += 1) {
    const date = new Date(start.getTime() + i * DAY)
    buckets.set(dayKey(date), {
      label: `${date.getDate()} ${MONTHS[date.getMonth()]}`,
      short: `${date.getDate()}`,
      value: 0,
    })
  }
  for (const row of rows) {
    const bucket = buckets.get(dayKey(row.date))
    if (bucket) bucket.value += 1
  }
  return [...buckets.values()]
}

/** A patient counts as new when their first visit with the doctor was a first consultation. */
export function newVsFollowUp(days = 28, appointments) {
  const { rows } = myConsultations(days, appointments)
  const first = new Map()
  for (const row of rows) {
    const current = first.get(row.patientId)
    if (!current || row.date < current.date) first.set(row.patientId, row)
  }
  let fresh = 0
  let follow = 0
  for (const row of first.values()) {
    if (row.type === 'Consultation' || row.type === 'Assessment') fresh += 1
    else follow += 1
  }
  return { fresh, follow }
}

/** Average pain at the start of each plan against the latest session. */
export function planOutcomes(extraSessions = []) {
  let startTotal = 0
  let latestTotal = 0
  let count = 0
  const combined = extraSessions.length ? [...engineSessions, ...extraSessions] : engineSessions

  for (const plan of plans.filter((p) => p.doctor === DOCTOR.name)) {
    const rows = combined
      .filter((s) => s.patientId === plan.patientId && s.status === 'Completed')
      .sort((a, b) => a.date - b.date)
    if (!rows.length) continue
    const cycle = rows.slice(-Math.max(1, plan.completed))
    startTotal += cycle[0].painBefore
    latestTotal += cycle[cycle.length - 1].painBefore
    count += 1
  }

  return {
    count,
    rows: [
      { label: 'Plan start', value: count ? Number((startTotal / count).toFixed(1)) : 0 },
      { label: 'Latest session', value: count ? Number((latestTotal / count).toFixed(1)) : 0 },
    ],
  }
}
