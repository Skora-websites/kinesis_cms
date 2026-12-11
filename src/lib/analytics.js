import {
  NOW,
  appointmentList as allAppointments,
  charges as allCharges,
  consultations as allConsultations,
  dayKey,
  formatInr,
  patients as allPatients,
  payments as allPayments,
  plans as allPlans,
  sessions as allSessions,
} from './engine'

/* ------------------------------------------------------------- date ranges */

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
const endOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'quarter', label: 'Last 3 months' },
  { id: 'custom', label: 'Custom range' },
]

export function rangeLabel(from, to) {
  if (dayKey(from) === dayKey(to)) {
    return `${from.getDate()} ${MONTH_SHORT[from.getMonth()]} ${from.getFullYear()}`
  }
  if (from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()) {
    return `${from.getDate()}–${to.getDate()} ${MONTH_SHORT[to.getMonth()]} ${to.getFullYear()}`
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${MONTH_SHORT[from.getMonth()]}–${MONTH_SHORT[to.getMonth()]} ${to.getFullYear()}`
  }
  return `${MONTH_SHORT[from.getMonth()]} ${from.getFullYear()} – ${MONTH_SHORT[to.getMonth()]} ${to.getFullYear()}`
}

export function periodRange(period, custom) {
  const today = startOfDay(NOW)
  let from = today
  let to = endOfDay(NOW)

  if (period === 'week') {
    const monday = addDays(today, -((today.getDay() + 6) % 7))
    from = monday
  } else if (period === 'month') {
    from = new Date(today.getFullYear(), today.getMonth(), 1)
  } else if (period === 'quarter') {
    from = new Date(today.getFullYear(), today.getMonth() - 2, 1)
  } else if (period === 'custom' && custom?.from && custom?.to) {
    const parsedFrom = new Date(`${custom.from}T00:00:00`)
    const parsedTo = new Date(`${custom.to}T00:00:00`)
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      const low = parsedFrom <= parsedTo ? parsedFrom : parsedTo
      const high = parsedFrom <= parsedTo ? parsedTo : parsedFrom
      from = startOfDay(low)
      to = endOfDay(high)
    }
  }

  const length = Math.max(1, Math.round((startOfDay(to) - startOfDay(from)) / 86400000) + 1)
  const prevTo = endOfDay(addDays(from, -1))
  const prevFrom = startOfDay(addDays(from, -length))

  return {
    from,
    to,
    length,
    prevFrom,
    prevTo,
    label: rangeLabel(from, to),
    bucket: period === 'quarter' || period === 'custom' ? 'week' : 'day',
  }
}

const inRange = (date, from, to) => date >= from && date <= to

/* ------------------------------------------------------------------- scope */

export const unpaidChargeIds = new Set()
export const chargesByPatient = new Map()

function indexCharges() {
  const paid = new Set(allPayments.map((p) => p.chargeId))
  for (const c of allCharges) {
    if (!paid.has(c.id)) unpaidChargeIds.add(c.id)
    if (!chargesByPatient.has(c.patientId)) chargesByPatient.set(c.patientId, [])
    chargesByPatient.get(c.patientId).push(c)
  }
}
indexCharges()

const byClinic = (rows, clinicId) => (clinicId === 'all' ? rows : rows.filter((r) => r.clinicId === clinicId))

export function getScope({ clinicId = 'all', from, to }) {
  const appointments = byClinic(allAppointments, clinicId).filter(
    (a) => inRange(a.date, from, to) && a.date <= to
  )
  const payments = byClinic(allPayments, clinicId).filter((p) => inRange(p.date, from, to))
  const sessions = byClinic(allSessions, clinicId).filter((s) => inRange(s.date, from, to))
  const consultations = byClinic(allConsultations, clinicId).filter((c) => inRange(c.date, from, to))
  const plans = byClinic(allPlans, clinicId)
  const patients = allPatients.filter(
    (p) => (clinicId === 'all' || p.firstVisitClinic === clinicId) && inRange(p.registeredAt, from, to)
  )

  return { clinicId, from, to, appointments, payments, sessions, consultations, plans, patients }
}

// Dues are chased for the last three months, not for the whole year.
export function getOutstanding(clinicId = 'all', days = 90) {
  const since = addDays(NOW, -days)
  const rows = byClinic(allCharges, clinicId).filter(
    (c) => c.date <= NOW && c.date >= since && unpaidChargeIds.has(c.id)
  )
  const patients = new Set(rows.map((c) => c.patientId))
  return {
    amount: rows.reduce((sum, c) => sum + c.amount, 0),
    charges: rows.length,
    patients: patients.size,
  }
}

/* --------------------------------------------------------------------- kpi */

const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] ?? 0), 0)

function change(current, previous) {
  if (!previous) return { value: current ? 100 : 0, direction: current ? 'up' : 'flat', label: 'no earlier data' }
  const delta = ((current - previous) / previous) * 100
  return {
    value: Math.abs(delta),
    direction: delta > 0.4 ? 'up' : delta < -0.4 ? 'down' : 'flat',
  }
}

export function summarise(scope, previousScope) {
  const completed = scope.appointments.filter((a) => a.status === 'Completed').length
  const noShow = scope.appointments.filter((a) => a.status === 'No-show').length
  const cancelled = scope.appointments.filter((a) => a.status === 'Cancelled').length
  const attended = completed + noShow
  const pains = scope.sessions.map((s) => s.painBefore - s.painAfter)

  const prescribed = sum(scope.plans, 'prescribed')
  const doneInPlans = sum(scope.plans, 'completed')

  const base = {
    collections: sum(scope.payments, 'amount'),
    appointments: scope.appointments.length,
    completed,
    noShow,
    cancelled,
    noShowRate: attended ? (noShow / attended) * 100 : 0,
    sessions: scope.sessions.length,
    newPatients: scope.patients.length,
    avgPainDrop: pains.length ? pains.reduce((a, b) => a + b, 0) / pains.length : 0,
    planCompletion: prescribed ? (doneInPlans / prescribed) * 100 : 0,
    prescribed,
    doneInPlans,
    avgTicket: scope.payments.length ? sum(scope.payments, 'amount') / scope.payments.length : 0,
  }

  if (!previousScope) return base

  return {
    ...base,
    changes: {
      collections: change(base.collections, sum(previousScope.payments, 'amount')),
      appointments: change(base.appointments, previousScope.appointments.length),
      sessions: change(base.sessions, previousScope.sessions.length),
      newPatients: change(base.newPatients, previousScope.patients.length),
      noShowRate: change(
        base.noShowRate,
        previousScope.appointments.length
          ? (previousScope.appointments.filter((a) => a.status === 'No-show').length /
              Math.max(1, previousScope.appointments.filter((a) => a.status === 'Completed' || a.status === 'No-show').length)) *
              100
          : 0
      ),
    },
  }
}

export function outstandingByPatient(clinicId = 'all', days = 90) {
  const since = addDays(NOW, -days)
  const map = new Map()
  for (const charge of byClinic(allCharges, clinicId)) {
    if (charge.date > NOW || charge.date < since || !unpaidChargeIds.has(charge.id)) continue
    const row = map.get(charge.patientId) ?? { patientId: charge.patientId, amount: 0, charges: 0 }
    row.amount += charge.amount
    row.charges += 1
    map.set(charge.patientId, row)
  }
  return map
}

/** Today's appointments, enriched for the reception desk. */
export function todayQueue(clinicId = 'all') {
  const range = periodRange('today')
  const scope = getScope({ clinicId, from: range.from, to: range.to })
  const planByPatient = new Map(scope.plans.map((plan) => [plan.patientId, plan]))
  const dues = outstandingByPatient(clinicId)
  const patients = new Map(allPatients.map((p) => [p.id, p]))

  const rows = scope.appointments
    .slice()
    .sort((a, b) => a.date - b.date)
    .map((appt) => {
      const plan = planByPatient.get(appt.patientId)
      const total = plan?.prescribed ?? 10
      const session =
        appt.type === 'Physiotherapy'
          ? ((Math.max(1, appt.sessionNumber ?? 1) - 1) % total) + 1
          : null
      const patient = patients.get(appt.patientId)

      return {
        ...appt,
        patient,
        due: dues.get(appt.patientId)?.amount ?? 0,
        plan,
        session,
        visitLabel:
          appt.type === 'Physiotherapy'
            ? `Physio \u00b7 Session ${session} of ${total}`
            : appt.type === 'Consultation'
              ? `Consult \u00b7 ${appt.diagnosis ?? 'first visit'}`
              : appt.type === 'Follow-up'
                ? `Follow-up \u00b7 ${appt.diagnosis ?? 'review'}`
                : 'Assessment \u00b7 first visit',
      }
    })

  return { range, scope, rows, dues }
}

export function scopeForPeriod({ clinicId, period, custom, offsetPeriods = 0 }) {
  const range = periodRange(period, custom)
  if (!offsetPeriods) return { range, scope: getScope({ clinicId, from: range.from, to: range.to }) }
  return { range, scope: getScope({ clinicId, from: range.prevFrom, to: range.prevTo }) }
}

/* ------------------------------------------------------------------ series */

function bucketKeys(from, to, bucket) {
  const keys = []
  let cursor = startOfDay(from)
  const end = startOfDay(to)

  if (bucket === 'month') {
    cursor = new Date(from.getFullYear(), from.getMonth(), 1)
    while (cursor <= end) {
      keys.push({
        key: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`,
        label: MONTH_SHORT[cursor.getMonth()],
      })
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
    return keys
  }

  if (bucket === 'week') {
    while (cursor <= end) {
      keys.push({
        key: dayKey(cursor),
        label: `${cursor.getDate()} ${MONTH_SHORT[cursor.getMonth()]}`,
      })
      cursor = addDays(cursor, 7)
    }
    return keys
  }

  while (cursor <= end) {
    keys.push({ key: dayKey(cursor), label: `${cursor.getDate()} ${MONTH_SHORT[cursor.getMonth()]}` })
    cursor = addDays(cursor, 1)
  }
  return keys
}

function keyFor(date, bucket, from, keys) {
  if (bucket === 'month') {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }
  if (bucket === 'week' && from && keys?.length) {
    const offset = Math.floor((startOfDay(date) - startOfDay(from)) / (7 * 86400000))
    return keys[Math.max(0, Math.min(keys.length - 1, offset))]?.key
  }
  return dayKey(date)
}

const METRIC_SOURCE = {
  collections: (scope) => scope.payments,
  appointments: (scope) => scope.appointments,
  sessions: (scope) => scope.sessions,
  consultations: (scope) => scope.consultations,
  newPatients: (scope) => scope.patients,
}

export function series(scope, metric = 'collections', bucket = 'day') {
  const rows = METRIC_SOURCE[metric](scope)
  const valueKey = metric === 'collections' ? 'amount' : null
  const keys = bucketKeys(scope.from, scope.to, bucket)
  const buckets = new Map(keys.map((k) => [k.key, { ...k, value: 0 }]))

  for (const row of rows) {
    const k = keyFor(row.date ?? row.registeredAt, bucket, scope.from, keys)
    const bucketRow = buckets.get(k)
    if (bucketRow) bucketRow.value += valueKey ? row[valueKey] : 1
  }

  return [...buckets.values()].map((b) => ({ label: b.label, value: b.value }))
}

export const METRIC_LABEL = {
  collections: { title: 'Collections', valueLabel: 'Collected' },
  appointments: { title: 'Appointments', valueLabel: 'Appointments' },
  sessions: { title: 'Sessions completed', valueLabel: 'Sessions' },
  consultations: { title: 'Consultations', valueLabel: 'Consultations' },
  newPatients: { title: 'New patients', valueLabel: 'Patients' },
}

export function previousSeries(range, clinicId, metric, bucket) {
  const prevScope = getScope({ clinicId, from: range.prevFrom, to: range.prevTo })
  return series(prevScope, metric, bucket)
}

/* -------------------------------------------------------------- breakdowns */

const STATUS_ORDER = ['Completed', 'Checked in', 'Booked', 'No-show', 'Cancelled']

export function statusSplit(scope) {
  const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0]))
  for (const a of scope.appointments) {
    const key = a.status === 'Waiting' ? 'Checked in' : a.status
    if (counts[key] != null) counts[key] += 1
    else counts.Cancelled += 1
  }
  return STATUS_ORDER.filter((s) => counts[s] > 0).map((s) => ({ name: s, value: counts[s] }))
}

export function statusSeries(scope, bucket = 'week') {
  const targetBucket = bucket === 'month' ? 'month' : 'week'
  const keys = bucketKeys(scope.from, scope.to, targetBucket)
  const buckets = new Map(keys.map((k) => [k.key, { ...k }]))
  for (const a of scope.appointments) {
    const k = keyFor(a.date, targetBucket, scope.from, keys)
    const row = buckets.get(k)
    if (!row) continue
    const name = a.status === 'Waiting' ? 'Checked in' : a.status
    row[name] = (row[name] ?? 0) + 1
  }
  return [...buckets.values()]
}

export function paymentModes(scope) {
  const counts = new Map()
  for (const p of scope.payments) counts.set(p.mode, (counts.get(p.mode) ?? 0) + p.amount)
  return ['UPI', 'Card', 'Cash']
    .filter((m) => counts.get(m))
    .map((m) => ({ name: m, value: Math.round(counts.get(m)) }))
}

export function clinicSplit(scope) {
  const counts = new Map()
  for (const p of scope.payments) counts.set(p.clinicId, (counts.get(p.clinicId) ?? 0) + p.amount)
  return scope.clinicId === 'all'
    ? [...counts.entries()].map(([id, value]) => ({
        name: { noida: 'Noida', ghaziabad: 'Ghaziabad', delhi: 'Delhi' }[id] ?? id,
        value: Math.round(value),
      }))
    : []
}

export function therapistLoad(scope) {
  const counts = new Map()
  for (const s of scope.sessions) counts.set(s.therapist, (counts.get(s.therapist) ?? 0) + 1)
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
}

export function heatmapData(scope) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const hours = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
  const grid = days.map(() => hours.map(() => 0))

  for (const a of scope.appointments) {
    const dayIndex = (a.date.getDay() + 6) % 7
    const hourIndex = hours.indexOf(a.hour)
    if (hourIndex >= 0) grid[dayIndex][hourIndex] += 1
  }

  const flat = grid.flat()
  return { days, hours, grid, max: Math.max(1, ...flat), total: flat.reduce((s, v) => s + v, 0) }
}

export function todayTimeline(scope, now = NOW) {
  const rows = scope.appointments
    .filter((a) => a.date <= now || a.status === 'Booked' || a.status === 'Checked in')
    .sort((a, b) => a.date - b.date)
    .slice(0, 14)
  return {
    items: rows.map((a) => ({
      id: a.id,
      label: a.patientName,
      start: a.hour + a.date.getMinutes() / 60,
      end: a.hour + a.date.getMinutes() / 60 + 0.5,
      status: a.status,
      time: a.time,
      type: a.type,
    })),
    now: now.getHours() + now.getMinutes() / 60,
  }
}

export function painTrend(scope) {
  const sorted = [...scope.sessions].sort((a, b) => a.date - b.date)
  const step = Math.max(1, Math.ceil(sorted.length / 12))
  const out = []
  for (let i = 0; i < sorted.length; i += step) {
    const slice = sorted.slice(i, i + step)
    const avg = slice.reduce((s, x) => s + x.painBefore, 0) / slice.length
    out.push({
      label: `${slice[0].date.getDate()} ${MONTH_SHORT[slice[0].date.getMonth()]}`,
      value: Number(avg.toFixed(1)),
    })
  }
  return out
}

/* --------------------------------------------------------- role 2 hero tiles */

export function roleMetrics(roleKey, { summary, outstanding, range, clinic }) {
  const scopeText = clinic ? clinic.name : 'All clinics'

  if (roleKey === 'doctor') {
    const todayScope = getScope({
      clinicId: clinic?.id ?? 'all',
      from: startOfDay(NOW),
      to: endOfDay(NOW),
    })
    const seen = todayScope.appointments.filter((a) => a.status === 'Completed').length
    const remaining = todayScope.appointments.filter((a) =>
      ['Booked', 'Checked in'].includes(a.status)
    ).length
    return [
      {
        tone: 'green',
        label: 'Consultations today',
        value: String(
          todayScope.appointments.filter((a) => a.type !== 'Physiotherapy').length
        ),
        pill: 'On track',
        note: `${seen} seen · ${remaining} remaining`,
      },
      {
        tone: 'orange',
        label: 'Average pain relief',
        value: `${summary.avgPainDrop.toFixed(1)} pts`,
        pill: 'Needs attention',
        note: `${summary.sessions} sessions in ${range.label.toLowerCase()}`,
      },
    ]
  }

  if (roleKey === 'physio') {
    const todayScope = getScope({
      clinicId: clinic?.id ?? 'all',
      from: startOfDay(NOW),
      to: endOfDay(NOW),
    })
    const due = todayScope.appointments.filter((a) => a.type === 'Physiotherapy')
    const done = due.filter((a) => a.status === 'Completed').length
    return [
      {
        tone: 'green',
        label: 'Plan completion',
        value: `${Math.round(summary.planCompletion)}%`,
        pill: 'On track',
        note: `${summary.doneInPlans} of ${summary.prescribed} sessions prescribed`,
      },
      {
        tone: 'orange',
        label: 'Sessions today',
        value: String(due.length),
        pill: 'Needs attention',
        note: `${done} completed · ${due.length - done} still to go`,
      },
    ]
  }

  return [
    {
      tone: 'green',
      label: 'Collected this month',
      value: formatInr(summary.collections),
      pill: summary.changes?.collections?.direction === 'down' ? 'Below last month' : 'On track',
      note: `${scopeText} · ${range.label}`,
    },
    {
      tone: 'orange',
      label: 'Outstanding dues',
      value: formatInr(outstanding.amount),
      pill: 'Needs attention',
      note: `${outstanding.patients} patients with a balance`,
    },
  ]
}
