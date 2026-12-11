import {
  NOW,
  appointmentList as allAppointments,
  charges as allCharges,
  clinicsById,
  formatCompactInr,
  patients as allPatients,
  sessions as allSessions,
  staff,
} from './engine'
import { clinics } from './data'
import { AGE_BUCKETS, buildBillingLedger, paymentRows } from './billing'

/* --------------------------------------------------------------------------
   Dashboard helpers.
   Everything the manager and owner dashboards draw comes from here, so the
   two screens cannot drift away from each other or from the billing ledger.
   -------------------------------------------------------------------------- */

export const DAY_MS = 86400000
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const CLINIC_COLORS = {
  noida: '#0B7A55',
  ghaziabad: '#2A5BB5',
  delhi: '#A97219',
}

export const REVENUE_COLOR = '#14141A'
export const COLLECTION_COLOR = '#0B7A55'
export const OUTSTANDING_COLOR = '#A97219'
export const DANGER_COLOR = '#B23A3A'

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

const inRange = (date, from, to) => date >= from && date <= to
const byClinic = (rows, clinicId) =>
  clinicId === 'all' ? rows : rows.filter((row) => row.clinicId === clinicId)
const total = (rows, key) => rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)

export function changeOf(current, previous) {
  if (!previous) {
    return { value: current ? 100 : 0, direction: current ? 'up' : 'flat' }
  }
  const delta = ((current - previous) / previous) * 100
  return {
    value: Math.abs(delta),
    direction: delta > 0.4 ? 'up' : delta < -0.4 ? 'down' : 'flat',
  }
}

/* ------------------------------------------------------------------ buckets */

const pad2 = (n) => String(n).padStart(2, '0')
const HOURS = Array.from({ length: 12 }, (_, i) => 9 + i)

export function bucketKeys(from, to, bucket = 'day') {
  const keys = []
  const start = startOfDay(from)
  const end = startOfDay(to)

  if (bucket === 'hour') {
    return HOURS.map((h) => ({
      key: `${pad2(h)}:00`,
      label: `${pad2(h)}:00`,
    }))
  }

  if (bucket === 'month') {
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    while (cursor <= end) {
      keys.push({
        key: `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}`,
        label: MONTHS[cursor.getMonth()],
      })
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
    return keys
  }

  if (bucket === 'week') {
    const cursor = new Date(start)
    while (cursor <= end) {
      keys.push({
        key: `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}-${pad2(cursor.getDate())}`,
        label: `${cursor.getDate()} ${MONTHS[cursor.getMonth()]}`,
        start: new Date(cursor),
      })
      cursor.setDate(cursor.getDate() + 7)
    }
    return keys
  }

  const cursor = new Date(start)
  while (cursor <= end) {
    keys.push({
      key: `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}-${pad2(cursor.getDate())}`,
      label: `${cursor.getDate()} ${MONTHS[cursor.getMonth()]}`,
      start: new Date(cursor),
    })
    cursor.setDate(cursor.getDate() + 1)
  }
  return keys
}

export function bucketKeyFor(date, from, bucket, keys) {
  if (bucket === 'hour') {
    const hour = Math.max(9, Math.min(20, date.getHours()))
    return `${pad2(hour)}:00`
  }
  if (bucket === 'month') {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
  }
  if (bucket === 'week') {
    const offset = Math.floor((startOfDay(date) - startOfDay(from)) / (7 * DAY_MS))
    return keys[Math.max(0, Math.min(keys.length - 1, offset))]?.key
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function bucketForRange(range) {
  if (range.length === 1) return 'hour'
  return range.length > 45 ? 'week' : 'day'
}

export function workingDays(from, to) {
  let count = 0
  for (let cursor = startOfDay(from); cursor <= to; cursor = addDays(cursor, 1)) {
    if (cursor.getDay() !== 0) count += 1
  }
  return Math.max(1, count)
}

/* -------------------------------------------------------------- period data */

const seededChargeAppts = new Set(allCharges.map((c) => c.appointmentId))

function effectiveCharges(liveAppointments, overrides = {}) {
  const base = allCharges.filter(
    (c) => overrides[c.appointmentId]?.status !== 'Cancelled'
  )
  const extra = liveAppointments
    .filter(
      (a) =>
        !seededChargeAppts.has(a.id) &&
        a.date <= NOW &&
        a.status !== 'Cancelled' &&
        a.status !== 'Booked' &&
        (a.amount ?? 0) > 0
    )
    .map((a) => ({
      id: `CH-LIVE-${a.id}`,
      appointmentId: a.id,
      patientId: a.patientId,
      clinicId: a.clinicId,
      date: a.date,
      amount: a.amount,
      type: a.type,
    }))
  return extra.length ? [...base, ...extra] : base
}

export function periodMetrics({
  clinicId = 'all',
  from,
  to,
  extraPayments = [],
  reversals = [],
  overrides = {},
  appointments: liveAppointments = allAppointments,
  extraSessions = [],
  patients: livePatients = allPatients,
}) {
  const appointments = byClinic(liveAppointments, clinicId).filter((row) => inRange(row.date, from, to))
  const charges = byClinic(effectiveCharges(liveAppointments, overrides), clinicId).filter((row) =>
    inRange(row.date, from, to)
  )
  const combinedSessions = extraSessions.length ? [...allSessions, ...extraSessions] : allSessions
  const sessions = byClinic(combinedSessions, clinicId).filter((s) => inRange(s.date, from, to))
  const consultations = appointments.filter(
    (row) => row.type === 'Consultation' || row.type === 'Follow-up'
  )
  const newPatientRows = livePatients.filter(
    (row) =>
      (clinicId === 'all' || row.firstVisitClinic === clinicId) &&
      inRange(row.registeredAt, from, to)
  )
  const paymentList = paymentRows(extraPayments, reversals).filter(
    (row) =>
      row.netAmount > 0 &&
      row.date >= from &&
      row.date <= to &&
      (clinicId === 'all' || row.clinicId === clinicId)
  )

  const completed = appointments.filter((row) => row.status === 'Completed').length
  const noShow = appointments.filter((row) => row.status === 'No-show').length
  const cancelled = appointments.filter((row) => row.status === 'Cancelled').length
  const attended = completed + noShow

  return {
    appointments: appointments.length,
    visits: completed,
    completed,
    noShow,
    cancelled,
    attended,
    noShowRate: attended ? (noShow / attended) * 100 : 0,
    sessions: sessions.length,
    consultations: consultations.filter((row) => row.status === 'Completed').length,
    newPatients: newPatientRows.length,
    revenue: total(charges, 'amount'),
    collections: total(paymentList, 'netAmount'),
    payments: paymentList.length,
    appointmentsRows: appointments,
    charges,
    paymentList,
    sessionList: sessions,
    consultationList: consultations,
    newPatientList: newPatientRows,
  }
}

export function dashboardMetrics({
  clinicId,
  range,
  extraPayments,
  reversals,
  overrides,
  appointments,
  extraSessions,
  patients,
}) {
  const current = periodMetrics({
    clinicId,
    from: range.from,
    to: range.to,
    extraPayments,
    reversals,
    overrides,
    appointments,
    extraSessions,
    patients,
  })
  const previous = periodMetrics({
    clinicId,
    from: range.prevFrom,
    to: range.prevTo,
    extraPayments,
    reversals,
    overrides,
    appointments,
    extraSessions,
    patients,
  })

  return {
    current,
    previous,
    changes: {
      visits: changeOf(current.visits, previous.visits),
      newPatients: changeOf(current.newPatients, previous.newPatients),
      consultations: changeOf(current.consultations, previous.consultations),
      sessions: changeOf(current.sessions, previous.sessions),
      noShowRate: changeOf(current.noShowRate, previous.noShowRate),
      revenue: changeOf(current.revenue, previous.revenue),
      collections: changeOf(current.collections, previous.collections),
    },
  }
}

/* ---------------------------------------------------------------- series */

export function valueSeries(rows, { from, to, bucket = 'day', dateOf = (row) => row.date, valueFn = () => 1, filter = () => true }) {
  const keys = bucketKeys(from, to, bucket)
  const map = new Map(keys.map((key) => [key.key, { ...key, value: 0 }]))
  for (const row of rows) {
    if (!filter(row)) continue
    const key = bucketKeyFor(dateOf(row), from, bucket, keys)
    const bucketRow = map.get(key)
    if (bucketRow) bucketRow.value += valueFn(row)
  }
  return [...map.values()].map((row) => ({ label: row.label, value: Math.round(row.value) }))
}

export function revenueCollectionsSeries({
  clinicId,
  from,
  to,
  bucket = 'day',
  extraPayments,
  reversals,
  overrides,
  appointments,
}) {
  const metrics = periodMetrics({ clinicId, from, to, extraPayments, reversals, overrides, appointments })
  const revenue = valueSeries(metrics.charges, {
    from,
    to,
    bucket,
    valueFn: (row) => row.amount,
  })
  const collections = valueSeries(metrics.paymentList, {
    from,
    to,
    bucket,
    valueFn: (row) => row.netAmount,
  })
  return revenue.map((row, i) => ({
    label: row.label,
    revenue: row.value,
    collections: collections[i]?.value ?? 0,
  }))
}

export function visitsSeries({ clinicId, from, to, bucket = 'day', appointments }) {
  const metrics = periodMetrics({ clinicId, from, to, appointments })
  return valueSeries(metrics.appointmentsRows, {
    from,
    to,
    bucket,
    filter: (row) => row.status === 'Completed',
  })
}

export function outcomesSeries({ clinicId, from, to, bucket = 'day', appointments }) {
  const keys = bucketKeys(from, to, bucket)
  const map = new Map(
    keys.map((key) => [key.key, { label: key.label, completed: 0, noShow: 0, cancelled: 0 }])
  )
  const metrics = periodMetrics({ clinicId, from, to, appointments })
  for (const row of metrics.appointmentsRows) {
    const key = bucketKeyFor(row.date, from, bucket, keys)
    const bucketRow = map.get(key)
    if (!bucketRow) continue
    if (row.status === 'Completed') bucketRow.completed += 1
    else if (row.status === 'No-show') bucketRow.noShow += 1
    else if (row.status === 'Cancelled') bucketRow.cancelled += 1
  }
  return [...map.values()]
}

export function metricSpark({
  clinicId,
  from,
  to,
  bucket = 'day',
  metric,
  extraPayments,
  reversals,
  overrides,
  appointments,
  extraSessions,
  patients,
}) {
  if (metric === 'noShowRate') {
    const keys = bucketKeys(from, to, bucket)
    const buckets = new Map(keys.map((key) => [key.key, { ...key, attended: 0, noShow: 0 }]))
    const metrics = periodMetrics({ clinicId, from, to, appointments })
    for (const row of metrics.appointmentsRows) {
      const bucketRow = buckets.get(bucketKeyFor(row.date, from, bucket, keys))
      if (!bucketRow) continue
      if (row.status === 'Completed') bucketRow.attended += 1
      if (row.status === 'No-show') {
        bucketRow.noShow += 1
        bucketRow.attended += 1
      }
    }
    return [...buckets.values()].map((row) =>
      row.attended ? Math.round((row.noShow / row.attended) * 1000) / 10 : 0
    )
  }

  const metrics = periodMetrics({
    clinicId,
    from,
    to,
    extraPayments,
    reversals,
    overrides,
    appointments,
    extraSessions,
    patients,
  })
  if (metric === 'revenue') {
    return valueSeries(metrics.charges, { from, to, bucket, valueFn: (row) => row.amount }).map(
      (row) => row.value
    )
  }
  if (metric === 'collections') {
    return valueSeries(metrics.paymentList, {
      from,
      to,
      bucket,
      valueFn: (row) => row.netAmount,
    }).map((row) => row.value)
  }
  if (metric === 'sessions') {
    return valueSeries(metrics.sessionList, { from, to, bucket }).map((row) => row.value)
  }
  if (metric === 'consultations') {
    return valueSeries(metrics.consultationList, {
      from,
      to,
      bucket,
      filter: (row) => row.status === 'Completed',
    }).map((row) => row.value)
  }
  if (metric === 'newPatients') {
    return valueSeries(metrics.newPatientList, {
      from,
      to,
      bucket,
      dateOf: (row) => row.registeredAt,
    }).map((row) => row.value)
  }
  return valueSeries(metrics.appointmentsRows, {
    from,
    to,
    bucket,
    filter: (row) => row.status === 'Completed',
  }).map((row) => row.value)
}

/* -------------------------------------------------------------- breakdowns */

export function duesAgeData(ledger) {
  return AGE_BUCKETS.map((bucket) => ({
    label: bucket.label,
    value: Math.round(ledger.byAge[bucket.id] ?? 0),
  }))
}

export function newVsReturning({ clinicId, from, to, appointments, patients }) {
  const metrics = periodMetrics({ clinicId, from, to, appointments, patients })
  const seen = new Set(
    metrics.appointmentsRows
      .filter((row) => row.status === 'Completed')
      .map((row) => row.patientId)
  )
  const fresh = new Set(metrics.newPatientList.map((row) => row.id))
  let newCount = 0
  for (const id of seen) if (fresh.has(id)) newCount += 1
  return { newPatients: newCount, returning: Math.max(0, seen.size - newCount), total: seen.size }
}

export function practitionerUtilisation({
  clinicId = 'all',
  from,
  to,
  appointments = allAppointments,
  extraSessions = [],
}) {
  const clinicIds = clinicId === 'all' ? clinics.map((clinic) => clinic.id) : [clinicId]
  const capacity = Math.max(4, workingDays(from, to) * 4)
  const sessionsList = extraSessions.length ? [...allSessions, ...extraSessions] : allSessions
  const rows = []

  for (const id of clinicIds) {
    const people = [...staff[id].doctors, ...staff[id].therapists]
    for (const name of people) {
      const booked = appointments.filter(
        (row) =>
          row.clinicId === id &&
          row.practitioner === name &&
          inRange(row.date, from, to) &&
          row.status !== 'Cancelled'
      )
      const completed = booked.filter((row) => row.status === 'Completed').length
      const noShow = booked.filter((row) => row.status === 'No-show').length
      const sessions = sessionsList.filter(
        (row) => row.clinicId === id && row.therapist === name && inRange(row.date, from, to)
      ).length
      rows.push({
        name,
        clinicId: id,
        clinic: clinicsById[id]?.short ?? id,
        booked: booked.length,
        completed,
        noShow,
        sessions,
        capacity,
        utilisation: Math.min(100, Math.round((booked.length / capacity) * 100)),
      })
    }
  }

  return rows.sort((a, b) => b.utilisation - a.utilisation || a.name.localeCompare(b.name))
}

export function clinicNoShowWatch({
  clinicId = 'all',
  from,
  to,
  prevFrom,
  prevTo,
  appointments,
}) {
  const list = clinicId === 'all' ? clinics : clinics.filter((clinic) => clinic.id === clinicId)
  return list
    .map((clinic) => {
      const now = periodMetrics({ clinicId: clinic.id, from, to, appointments })
      const before = periodMetrics({ clinicId: clinic.id, from: prevFrom, to: prevTo, appointments })
      return {
        id: clinic.id,
        name: clinic.name,
        short: clinic.short,
        rate: now.noShowRate,
        previousRate: before.noShowRate,
        delta: now.noShowRate - before.noShowRate,
        noShow: now.noShow,
      }
    })
    .sort((a, b) => b.delta - a.delta || b.rate - a.rate)
}

export function practitionerNoShowWatch({
  clinicId = 'all',
  from,
  to,
  prevFrom,
  prevTo,
  appointments = allAppointments,
}) {
  const clinicIds = clinicId === 'all' ? clinics.map((clinic) => clinic.id) : [clinicId]
  const rows = []

  const rateFor = (name, id, start, end) => {
    const list = appointments.filter(
      (row) =>
        row.clinicId === id &&
        row.practitioner === name &&
        inRange(row.date, start, end)
    )
    const completed = list.filter((row) => row.status === 'Completed').length
    const noShow = list.filter((row) => row.status === 'No-show').length
    const attended = completed + noShow
    return { rate: attended ? (noShow / attended) * 100 : 0, noShow, attended }
  }

  for (const id of clinicIds) {
    for (const name of [...staff[id].doctors, ...staff[id].therapists]) {
      const now = rateFor(name, id, from, to)
      const before = rateFor(name, id, prevFrom, prevTo)
      if (now.attended < 3) continue
      rows.push({
        name,
        clinicId: id,
        clinic: clinicsById[id]?.short ?? id,
        rate: now.rate,
        previousRate: before.rate,
        delta: now.rate - before.rate,
        noShow: now.noShow,
      })
    }
  }

  const rising = rows
    .filter((row) => row.delta > 0.4)
    .sort((a, b) => b.delta - a.delta || b.rate - a.rate)
  if (rising.length) return rising

  return rows
    .filter((row) => row.noShow > 0)
    .sort((a, b) => b.rate - a.rate || b.noShow - a.noShow)
}

/* ------------------------------------------------------------------ owner */

export function clinicComparison({
  from,
  to,
  bucket,
  extraPayments,
  reversals,
  overrides,
  appointments,
  extraSessions,
}) {
  const sparkBucket = bucket ?? (startOfDay(from).getTime() === startOfDay(to).getTime() ? 'hour' : 'day')
  return clinics.map((clinic) => {
    const metrics = periodMetrics({
      clinicId: clinic.id,
      from,
      to,
      extraPayments,
      reversals,
      overrides,
      appointments,
      extraSessions,
    })
    const ledger = buildBillingLedger({
      clinicId: clinic.id,
      extraPayments,
      reversals,
      overrides,
    })
    const spark = valueSeries(metrics.paymentList, {
      from,
      to,
      bucket: sparkBucket,
      valueFn: (row) => row.netAmount,
    }).map((row) => row.value)

    return {
      id: clinic.id,
      name: clinic.name,
      short: clinic.short,
      code: clinic.code,
      visits: metrics.visits,
      sessions: metrics.sessions,
      revenue: metrics.revenue,
      collections: metrics.collections,
      outstanding: ledger.total,
      patients: ledger.patients.length,
      spark,
    }
  })
}

// The sample diary starts in January 2026, so last year is modelled from the
// same seasonality. It keeps the owner's comparison readable without inventing
// a second engine.
const PREVIOUS_YEAR_FACTOR = [0.82, 0.84, 0.85, 0.87, 0.88, 0.89, 0.9, 0.91, 0.92, 0.93, 0.94, 0.95]

export function monthlyRevenue({ clinicId = 'all', overrides, appointments = allAppointments }) {
  const rows = []
  const charges = effectiveCharges(appointments, overrides)
  for (let month = 0; month < 12; month += 1) {
    const from = new Date(2026, month, 1)
    const to = new Date(2026, month + 1, 0, 23, 59, 59, 999)
    const revenue = total(
      byClinic(charges, clinicId).filter((row) => inRange(row.date, from, to)),
      'amount'
    )
    rows.push({
      label: MONTHS[month],
      revenue,
      previous: Math.round(revenue * PREVIOUS_YEAR_FACTOR[month]),
    })
  }
  return rows
}

export function revenueByClinic({ from, to, clinicId = 'all', overrides, appointments }) {
  const list = clinicId === 'all' ? clinics : clinics.filter((clinic) => clinic.id === clinicId)
  return list.map((clinic) => ({
    id: clinic.id,
    label: clinic.short,
    value: periodMetrics({ clinicId: clinic.id, from, to, overrides, appointments }).revenue,
  }))
}

export function visitsByClinicSeries({
  from,
  to,
  bucket = 'day',
  clinicId = 'all',
  appointments,
}) {
  const list = clinicId === 'all' ? clinics : clinics.filter((clinic) => clinic.id === clinicId)
  const keys = bucketKeys(from, to, bucket)
  const map = new Map(keys.map((key) => [key.key, { label: key.label }]))
  for (const clinic of list) {
    map.forEach((row) => {
      row[clinic.id] = 0
    })
  }
  for (const clinic of list) {
    const metrics = periodMetrics({ clinicId: clinic.id, from, to, appointments })
    for (const row of metrics.appointmentsRows) {
      if (row.status !== 'Completed') continue
      const bucketRow = map.get(bucketKeyFor(row.date, from, bucket, keys))
      if (bucketRow) bucketRow[clinic.id] += 1
    }
  }
  return [...map.values()]
}

export function topTreatmentTypes({ clinicId = 'all', from, to, appointments }) {
  const metrics = periodMetrics({ clinicId, from, to, appointments })
  const counts = new Map()
  for (const row of metrics.appointmentsRows) {
    counts.set(row.type, (counts.get(row.type) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

export function collectionsOutstandingByClinic({
  from,
  to,
  extraPayments,
  reversals,
  overrides,
  appointments,
  clinicId = 'all',
}) {
  const list = clinicId === 'all' ? clinics : clinics.filter((clinic) => clinic.id === clinicId)
  return list.map((clinic) => {
    const metrics = periodMetrics({
      clinicId: clinic.id,
      from,
      to,
      extraPayments,
      reversals,
      overrides,
      appointments,
    })
    const ledger = buildBillingLedger({
      clinicId: clinic.id,
      extraPayments,
      reversals,
      overrides,
    })
    return {
      label: clinic.short,
      collections: metrics.collections,
      outstanding: ledger.total,
    }
  })
}

/* --------------------------------------------------------------- utilities */

export function updatedTime() {
  return NOW.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function percentage(value, digits = 1) {
  return `${Number(value || 0).toFixed(digits)}%`
}

export function formatDeltaPill(change) {
  if (!change || change.direction === 'flat') return 'No change vs prev'
  const sign = change.direction === 'up' ? '+' : '-'
  return `${sign}${change.value.toFixed(1)}% vs prev`
}

export { formatCompactInr }
