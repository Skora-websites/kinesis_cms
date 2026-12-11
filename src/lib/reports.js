import { buildBillingLedger } from './billing'
import {
  CLINIC_COLORS,
  MONTHS,
  bucketForRange,
  bucketKeyFor,
  bucketKeys,
  duesAgeData,
  formatCompactInr,
  outcomesSeries,
  periodMetrics,
} from './dashboard'

/* --------------------------------------------------------------------------
   Report definitions for the Reports screen.
   Each report returns the same shape: a chart, a table and a one-line summary.
   -------------------------------------------------------------------------- */

export const REPORT_TYPES = [
  {
    id: 'visits',
    label: 'Visits',
    description: 'Completed visits, no-shows and cancellations.',
  },
  {
    id: 'consultations',
    label: 'Consultations',
    description: 'Consultations and follow-ups seen by doctors.',
  },
  {
    id: 'sessions',
    label: 'Sessions',
    description: 'Physiotherapy sessions and average pain relief.',
  },
  {
    id: 'revenue',
    label: 'Revenue & collections',
    description: 'Billed revenue against money collected.',
  },
  {
    id: 'outstanding',
    label: 'Outstanding',
    description: 'Every open charge, oldest first.',
  },
  {
    id: 'appointments',
    label: 'Appointments',
    description: 'The appointment book for the selected range.',
  },
]

const moneyColumns = [
  { key: 'revenue', header: 'Revenue', align: 'right', format: 'inr' },
  { key: 'collections', header: 'Collections', align: 'right', format: 'inr' },
  { key: 'gap', header: 'Difference', align: 'right', format: 'inr' },
]

function bucketRows(from, to, bucket, shape) {
  const keys = bucketKeys(from, to, bucket)
  const map = new Map(keys.map((key) => [key.key, { label: key.label, ...shape }]))
  return { keys, map }
}

function bucketOf(date, from, bucket, keys) {
  return bucketKeyFor(date, from, bucket, keys)
}

export function buildReport(
  type,
  {
    clinicId = 'all',
    from,
    to,
    range,
    extraPayments = [],
    reversals = [],
    overrides = {},
    appointments: liveAppointments,
    extraSessions = [],
    patients,
  }
) {
  const bucket = bucketForRange(range ?? { length: 30 })
  const metrics = periodMetrics({
    clinicId,
    from,
    to,
    extraPayments,
    reversals,
    overrides,
    appointments: liveAppointments,
    extraSessions,
    patients,
  })

  if (type === 'visits') {
    const { keys, map } = bucketRows(from, to, bucket, { visits: 0, noShow: 0, cancelled: 0 })
    for (const row of metrics.appointmentsRows) {
      const bucketRow = map.get(bucketOf(row.date, from, bucket, keys))
      if (!bucketRow) continue
      if (row.status === 'Completed') bucketRow.visits += 1
      else if (row.status === 'No-show') bucketRow.noShow += 1
      else if (row.status === 'Cancelled') bucketRow.cancelled += 1
    }
    const rows = [...map.values()]
    return {
      id: type,
      title: 'Visits',
      description: 'Completed visits, no-shows and cancellations by period.',
      summary: `${metrics.visits.toLocaleString('en-IN')} completed visits · ${metrics.noShow} no-shows · ${metrics.cancelled} cancelled`,
      chart: {
        kind: 'bar',
        data: rows.map((row) => ({ label: row.label, value: row.visits })),
        bars: [{ key: 'value', label: 'Visits', color: CLINIC_COLORS.noida }],
        valueLabel: 'Visits',
        valueFormat: 'count',
        tickFormat: 'count',
      },
      columns: [
        { key: 'label', header: 'Period' },
        { key: 'visits', header: 'Visits', align: 'right', format: 'number' },
        { key: 'noShow', header: 'No-shows', align: 'right', format: 'number' },
        { key: 'cancelled', header: 'Cancelled', align: 'right', format: 'number' },
      ],
      rows,
    }
  }

  if (type === 'consultations') {
    const { keys, map } = bucketRows(from, to, bucket, { consultations: 0, followUps: 0 })
    for (const row of metrics.consultationList) {
      if (row.status !== 'Completed') continue
      const bucketRow = map.get(bucketOf(row.date, from, bucket, keys))
      if (!bucketRow) continue
      bucketRow.consultations += 1
      if (row.type === 'Follow-up') bucketRow.followUps += 1
    }
    const rows = [...map.values()]
    return {
      id: type,
      title: 'Consultations',
      description: 'Consultations and follow-ups completed by the doctors.',
      summary: `${metrics.consultations.toLocaleString('en-IN')} consultations completed`,
      chart: {
        kind: 'bar',
        data: rows.map((row) => ({ label: row.label, value: row.consultations })),
        bars: [{ key: 'value', label: 'Consultations', color: CLINIC_COLORS.ghaziabad }],
        valueLabel: 'Consultations',
        valueFormat: 'count',
        tickFormat: 'count',
      },
      columns: [
        { key: 'label', header: 'Period' },
        { key: 'consultations', header: 'Consultations', align: 'right', format: 'number' },
        { key: 'followUps', header: 'Follow-ups', align: 'right', format: 'number' },
      ],
      rows,
    }
  }

  if (type === 'sessions') {
    const { keys, map } = bucketRows(from, to, bucket, { sessions: 0, painDrop: 0 })
    for (const row of metrics.sessionList) {
      const bucketRow = map.get(bucketOf(row.date, from, bucket, keys))
      if (!bucketRow) continue
      bucketRow.sessions += 1
      bucketRow.painDrop += Math.max(0, (row.painBefore ?? 0) - (row.painAfter ?? 0))
    }
    const rows = [...map.values()].map((row) => ({
      ...row,
      avgDrop: row.sessions ? row.painDrop / row.sessions : 0,
    }))
    return {
      id: type,
      title: 'Sessions',
      description: 'Physiotherapy sessions completed and the average pain relief.',
      summary: `${metrics.sessions.toLocaleString('en-IN')} sessions · ${averagePainDrop(metrics.sessionList)} average relief`,
      chart: {
        kind: 'bar',
        data: rows.map((row) => ({ label: row.label, value: row.sessions })),
        bars: [{ key: 'value', label: 'Sessions', color: CLINIC_COLORS.noida }],
        valueLabel: 'Sessions',
        valueFormat: 'count',
        tickFormat: 'count',
      },
      columns: [
        { key: 'label', header: 'Period' },
        { key: 'sessions', header: 'Sessions', align: 'right', format: 'number' },
        { key: 'avgDrop', header: 'Avg pain relief', align: 'right', format: 'points' },
      ],
      rows,
    }
  }

  if (type === 'revenue') {
    const { keys, map } = bucketRows(from, to, bucket, { revenue: 0, collections: 0 })
    for (const row of metrics.charges) {
      const bucketRow = map.get(bucketOf(row.date, from, bucket, keys))
      if (bucketRow) bucketRow.revenue += row.amount
    }
    for (const row of metrics.paymentList) {
      const bucketRow = map.get(bucketOf(row.date, from, bucket, keys))
      if (bucketRow) bucketRow.collections += row.netAmount
    }
    const rows = [...map.values()].map((row) => ({
      ...row,
      gap: row.revenue - row.collections,
    }))
    return {
      id: type,
      title: 'Revenue & collections',
      description: 'Billed revenue against the money actually collected.',
      summary: `${formatCompactInr(metrics.revenue)} billed · ${formatCompactInr(metrics.collections)} collected`,
      chart: {
        kind: 'series',
        data: rows.map((row) => ({
          label: row.label,
          revenue: row.revenue,
          collections: row.collections,
        })),
        series: [
          { key: 'revenue', label: 'Revenue', color: '#14141A' },
          { key: 'collections', label: 'Collections', color: CLINIC_COLORS.noida },
        ],
      },
      columns: [{ key: 'label', header: 'Period' }, ...moneyColumns],
      rows,
    }
  }

  if (type === 'outstanding') {
    const ledger = buildBillingLedger({ clinicId, extraPayments, reversals, overrides })
    const rows = ledger.patients.map((row) => ({
      id: row.id,
      patient: row.name,
      mobile: row.mobile,
      clinic: row.clinicName,
      amount: row.amount,
      oldest: row.oldestAge,
      charges: row.charges,
    }))
    return {
      id: type,
      title: 'Outstanding',
      description: 'Open charges after every payment and reversal, oldest first.',
      summary: `${formatCompactInr(ledger.total)} across ${ledger.patients.length} patients`,
      chart: {
        kind: 'bar',
        data: duesAgeData(ledger),
        bars: [{ key: 'value', label: 'Outstanding', color: '#A97219' }],
        valueLabel: 'Outstanding',
        valueFormat: 'inr',
        tickFormat: 'inr',
      },
      columns: [
        { key: 'patient', header: 'Patient' },
        { key: 'clinic', header: 'Clinic', className: 'hidden lg:table-cell' },
        { key: 'amount', header: 'Outstanding', align: 'right', format: 'inr' },
        { key: 'oldest', header: 'Oldest charge', align: 'right', format: 'days' },
        { key: 'charges', header: 'Open charges', align: 'right', format: 'number' },
      ],
      rows,
    }
  }

  const appointments = metrics.appointmentsRows
    .slice()
    .sort((a, b) => b.date - a.date)
    .map((row) => ({
      id: row.id,
      date: row.date,
      patient: row.patientName,
      clinic: row.clinicName,
      type: row.type,
      practitioner: row.practitioner,
      status: row.status,
      time: row.time,
    }))
  const outcomes = outcomesSeries({
    clinicId,
    from,
    to,
    bucket,
    appointments: liveAppointments,
  })

  return {
    id: 'appointments',
    title: 'Appointments',
    description: 'The appointment book for the selected range, newest first.',
    summary: `${appointments.length.toLocaleString('en-IN')} appointments · ${metrics.noShowRate.toFixed(1)}% no-show rate`,
    chart: {
      kind: 'stacked',
      data: outcomes,
      bars: [
        { key: 'completed', label: 'Completed', color: '#0B6150' },
        { key: 'noShow', label: 'No-show', color: '#B23A3A' },
        { key: 'cancelled', label: 'Cancelled', color: '#E4A9A9' },
      ],
      valueLabel: 'Appointments',
    },
    columns: [
      { key: 'date', header: 'Date', format: 'date' },
      { key: 'time', header: 'Time', align: 'right' },
      { key: 'patient', header: 'Patient' },
      { key: 'clinic', header: 'Clinic', className: 'hidden lg:table-cell' },
      { key: 'type', header: 'Visit' },
      { key: 'practitioner', header: 'Practitioner', className: 'hidden xl:table-cell' },
      { key: 'status', header: 'Status', format: 'status' },
    ],
    rows: appointments,
  }
}

function averagePainDrop(sessions) {
  if (!sessions.length) return '0.0 pts'
  const value =
    sessions.reduce((sum, row) => sum + Math.max(0, (row.painBefore ?? 0) - (row.painAfter ?? 0)), 0) /
    sessions.length
  return `${value.toFixed(1)} pts`
}

export function reportDateLabel(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}
