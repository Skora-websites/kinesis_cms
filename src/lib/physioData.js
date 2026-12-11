import {
  NOW,
  dayKey,
  plans,
  prescriptions,
  sessions as engineSessions,
} from './engine'
import { sessionNote } from './patientProfile'

export const PHYSIO = { name: 'Sneha Kulkarni', clinicId: 'noida' }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY = 86400000

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export const fmtShort = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`

/** Monday of the week that contains `date`. */
export function mondayOf(date = NOW) {
  const day = startOfDay(date)
  return addDays(day, -((day.getDay() + 6) % 7))
}

export function sessionsThisWeek(extra = []) {
  const monday = mondayOf(NOW)
  const rows = [
    ...engineSessions.filter(
      (s) => s.therapist === PHYSIO.name && s.date >= monday && s.date <= NOW
    ),
    ...extra.filter((s) => s.therapist === PHYSIO.name && s.date >= monday),
  ]
  const buckets = new Map()
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(monday, i)
    buckets.set(dayKey(date), { label: DAY_LABEL[date.getDay()], value: 0 })
  }
  for (const row of rows) {
    const bucket = buckets.get(dayKey(row.date))
    if (bucket) bucket.value += 1
  }
  return [...buckets.values()]
}

/** Average pain drop per session, and the weekly trend for the last 4 weeks. */
export function painReduction(extra = []) {
  const since = addDays(startOfDay(NOW), -27)
  const rows = [
    ...engineSessions.filter((s) => s.therapist === PHYSIO.name && s.date >= since),
    ...extra.filter((s) => s.therapist === PHYSIO.name),
  ].filter((s) => s.painBefore != null && s.painAfter != null)

  if (!rows.length) return { average: 0, count: 0, trend: [] }

  const drop = (s) => Math.max(0, s.painBefore - s.painAfter)
  const average = rows.reduce((sum, s) => sum + drop(s), 0) / rows.length

  const trend = []
  for (let week = 3; week >= 0; week -= 1) {
    const end = addDays(startOfDay(NOW), -week * 7)
    const start = addDays(end, -6)
    const weekRows = rows.filter((s) => s.date >= start && s.date <= new Date(end.getTime() + DAY - 1))
    const value = weekRows.length
      ? weekRows.reduce((sum, s) => sum + drop(s), 0) / weekRows.length
      : 0
    trend.push({ label: `${MONTHS[start.getMonth()]} ${start.getDate()}`, value: Number(value.toFixed(1)) })
  }

  return { average, count: rows.length, trend }
}

export function clinicPlans() {
  return plans.filter((p) => p.clinicId === PHYSIO.clinicId)
}

export function planRemaining(plan, extraCount = 0) {
  const done = Math.min(plan.prescribed, plan.completed + extraCount)
  return Math.max(0, plan.prescribed - done)
}

export function plansFinishingThisWeek(extra = []) {
  const rows = []
  for (const plan of clinicPlans()) {
    const extraCount = extra.filter((s) => s.patientId === plan.patientId).length
    const remaining = planRemaining(plan, extraCount)
    const weekLoad = typeof plan.frequency === 'number' ? plan.frequency : 3
    if (remaining > 0 && remaining <= weekLoad) rows.push(plan)
  }
  return rows
}

export function planFor(patientId) {
  return plans.find((p) => p.patientId === patientId) ?? null
}

export function prescriptionFor(patientId) {
  return prescriptions.find((rx) => rx.patientId === patientId) ?? null
}

/** The note from the patient's most recent session, for the card preview. */
export function lastSessionNote(patientId, extra = []) {
  const rows = [
    ...engineSessions.filter((s) => s.patientId === patientId),
    ...extra.filter((s) => s.patientId === patientId),
  ].sort((a, b) => b.date - a.date)
  if (!rows.length) return 'First session, no earlier notes.'
  return rows[0].notes?.trim() || sessionNote(rows[0])
}

export function planProgress(plan, extraCount = 0) {
  if (!plan) return { done: 0, total: 0, pct: 0 }
  const done = Math.min(plan.prescribed, plan.completed + extraCount)
  return { done, total: plan.prescribed, pct: (done / Math.max(1, plan.prescribed)) * 100 }
}

/** The next slot, based on how often the plan runs. */
export function suggestNextSlot(frequency, from = NOW) {
  let days = 3
  if (typeof frequency === 'number') days = Math.max(1, Math.round(7 / frequency))
  else if (frequency === 'Daily') days = 1
  else if (frequency === '3× week') days = 2
  else if (frequency === '2× week') days = 3
  else if (frequency === 'Weekly') days = 7

  let date = addDays(startOfDay(from), days)
  if (date.getDay() === 0) date = addDays(date, 1)

  const input = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`

  return {
    date: input,
    label: `${DAY_LABEL[date.getDay()]} ${fmtShort(date)}`,
    day: date,
  }
}

export function timeOptions() {
  return ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00']
}
