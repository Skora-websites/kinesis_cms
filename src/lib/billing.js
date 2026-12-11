import {
  NOW,
  charges as allCharges,
  dayKey,
  formatInr,
  patients as allPatients,
  payments as enginePayments,
} from './engine'
import { clinics } from './data'
import { periodRange } from './analytics'

/* --------------------------------------------------------------------------
   Billing helpers.
   One ledger for the billing screen, the payment drawer and the patient
   profile: seeded charges, payments taken this session, and reversals.
   -------------------------------------------------------------------------- */

export const DAY_MS = 86400000
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const AGE_BUCKETS = [
  { id: '0-30', label: '0–30 days', min: 0, max: 30 },
  { id: '31-60', label: '31–60 days', min: 31, max: 60 },
  { id: '60+', label: '60+ days', min: 61, max: Infinity },
]

export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

export const ageInDays = (date) =>
  Math.max(0, Math.round((startOfDay(NOW) - startOfDay(date)) / DAY_MS))

export function bucketForAge(days) {
  return AGE_BUCKETS.find((b) => days >= b.min && days <= b.max)?.id ?? '60+'
}

export function shortDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function longDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

const patientById = new Map(allPatients.map((p) => [p.id, p]))
const chargeById = new Map(allCharges.map((c) => [c.id, c]))
const clinicById = new Map(clinics.map((c) => [c.id, c]))

function reversalTotals(reversals = []) {
  const map = new Map()
  for (const row of reversals) {
    map.set(row.paymentId, (map.get(row.paymentId) ?? 0) + (row.amount ?? 0))
  }
  return map
}

export function receiptNoFor(payment) {
  if (payment.receiptNo) return payment.receiptNo
  const digits = String(payment.id ?? '').replace(/\D/g, '')
  const tail = (digits.slice(-4) || '0001').padStart(4, '0')
  return `KP/26-27/${tail}`
}

export function receiptItemsFor(payment) {
  if (payment.items?.length) return payment.items
  const charge = chargeById.get(payment.chargeId)
  return [
    {
      service: charge?.type ?? 'Clinic services',
      sessions: 1,
      amount: payment.amount,
    },
  ]
}

/** Every payment, seeded or taken at the desk, with its reversal state. */
export function paymentRows(extraPayments = [], reversals = []) {
  const reversedByPayment = reversalTotals(reversals)
  return [...enginePayments, ...extraPayments]
    .map((payment) => {
      const patient = patientById.get(payment.patientId)
      const reversedAmount = Math.min(payment.amount, reversedByPayment.get(payment.id) ?? 0)
      return {
        ...payment,
        dateKey: payment.dateKey ?? dayKey(payment.date),
        patientName: payment.patientName ?? patient?.name ?? 'Patient',
        mobile: payment.mobile ?? patient?.mobile ?? '',
        grossAmount: payment.amount,
        reversedAmount,
        netAmount: Math.max(0, payment.amount - reversedAmount),
        reversed: reversedAmount >= payment.amount - 0.5,
        receiptNo: receiptNoFor(payment),
        clinicName: clinicById.get(payment.clinicId)?.name ?? payment.clinicId,
        items: receiptItemsFor(payment),
      }
    })
    .sort((a, b) => b.date - a.date)
}

export function paymentsForDay({ extraPayments, reversals, clinicId = 'all', date = NOW }) {
  const key = dayKey(date)
  return paymentRows(extraPayments, reversals).filter(
    (p) => p.dateKey === key && (clinicId === 'all' || p.clinicId === clinicId)
  )
}

export function paymentsInRange({ extraPayments, reversals, clinicId = 'all', from, to }) {
  return paymentRows(extraPayments, reversals).filter(
    (p) => p.date >= from && p.date <= to && (clinicId === 'all' || p.clinicId === clinicId)
  )
}

/* ------------------------------------------------------------ collections */

function bucketKeys(from, to, bucket) {
  const keys = []
  const start = startOfDay(from)
  const end = startOfDay(to)

  if (bucket === 'week') {
    const cursor = new Date(start)
    while (cursor <= end) {
      keys.push({
        key: dayKey(cursor),
        label: shortDate(cursor),
        start: new Date(cursor),
      })
      cursor.setDate(cursor.getDate() + 7)
    }
    return keys
  }

  const cursor = new Date(start)
  while (cursor <= end) {
    keys.push({ key: dayKey(cursor), label: shortDate(cursor), start: new Date(cursor) })
    cursor.setDate(cursor.getDate() + 1)
  }
  return keys
}

function bucketKeyFor(date, from, bucket, keys) {
  if (bucket !== 'week') return dayKey(date)
  const offset = Math.floor((startOfDay(date) - startOfDay(from)) / (7 * DAY_MS))
  return keys[Math.max(0, Math.min(keys.length - 1, offset))]?.key
}

function bucketCollections(rows, from, to, bucket) {
  const keys = bucketKeys(from, to, bucket)
  const buckets = new Map(keys.map((k) => [k.key, { ...k, value: 0 }]))
  for (const row of rows) {
    const key = bucketKeyFor(row.date, from, bucket, keys)
    const bucketRow = buckets.get(key)
    if (bucketRow) bucketRow.value += row.netAmount
  }
  return [...buckets.values()].map((b) => ({ label: b.label, value: Math.round(b.value) }))
}

/** Current period collections plus the same-length previous period. */
export function collectionsTrend({ period = 'month', clinicId = 'all', extraPayments, reversals }) {
  const range = periodRange(period)
  const currentRows = paymentsInRange({
    extraPayments,
    reversals,
    clinicId,
    from: range.from,
    to: range.to,
  })
  const previousRows = paymentsInRange({
    extraPayments,
    reversals,
    clinicId,
    from: range.prevFrom,
    to: range.prevTo,
  })
  const data = bucketCollections(currentRows, range.from, range.to, range.bucket)
  const previous = bucketCollections(previousRows, range.prevFrom, range.prevTo, range.bucket)

  return {
    range,
    data,
    comparison: previous.map((row) => row.value),
    total: data.reduce((sum, row) => sum + row.value, 0),
    previousTotal: previous.reduce((sum, row) => sum + row.value, 0),
  }
}

export function paymentModeSplit({ from, to, clinicId = 'all', extraPayments, reversals }) {
  const rows = paymentsInRange({ extraPayments, reversals, clinicId, from, to })
  const totals = new Map()
  for (const row of rows) {
    totals.set(row.mode, (totals.get(row.mode) ?? 0) + row.netAmount)
  }
  return ['UPI', 'Card', 'Cash']
    .filter((mode) => (totals.get(mode) ?? 0) > 0)
    .map((mode) => ({ name: mode, value: Math.round(totals.get(mode)) }))
}

/* ------------------------------------------------------------------ ledger */

/**
 * Outstanding charges by patient, after seeded payments, desk payments and
 * reversals. Credits settle a patient's oldest charge first.
 */
export function buildBillingLedger({
  clinicId = 'all',
  extraPayments = [],
  reversals = [],
  overrides = {},
  days = null,
} = {}) {
  const reversedByPayment = reversalTotals(reversals)
  const since = days == null ? null : addDays(NOW, -days)

  // What each charge has actually collected from the seeded engine.
  const paidByCharge = new Map()
  for (const payment of enginePayments) {
    if (!payment.chargeId) continue
    const net = Math.max(0, payment.amount - (reversedByPayment.get(payment.id) ?? 0))
    paidByCharge.set(payment.chargeId, (paidByCharge.get(payment.chargeId) ?? 0) + net)
  }

  // Payments taken this session have no single charge, so they are a credit.
  const creditByPatient = new Map()
  for (const payment of extraPayments) {
    if (clinicId !== 'all' && payment.clinicId !== clinicId) continue
    const net = Math.max(0, payment.amount - (reversedByPayment.get(payment.id) ?? 0))
    creditByPatient.set(payment.patientId, (creditByPatient.get(payment.patientId) ?? 0) + net)
  }

  const openByPatient = new Map()
  for (const charge of allCharges) {
    if (clinicId !== 'all' && charge.clinicId !== clinicId) continue
    if (charge.date > NOW) continue
    if (since && charge.date < since) continue
    if (overrides[charge.appointmentId]?.status === 'Cancelled') continue

    const paid = Math.min(charge.amount, paidByCharge.get(charge.id) ?? 0)
    const remaining = charge.amount - paid
    if (remaining <= 0.5) continue

    const daysOld = ageInDays(charge.date)
    const line = {
      ...charge,
      service: charge.type,
      sessions: 1,
      paid,
      remaining,
      ageDays: daysOld,
      bucket: bucketForAge(daysOld),
      clinicName: clinicById.get(charge.clinicId)?.name ?? charge.clinicId,
    }
    if (!openByPatient.has(charge.patientId)) openByPatient.set(charge.patientId, [])
    openByPatient.get(charge.patientId).push(line)
  }

  const byAge = Object.fromEntries(AGE_BUCKETS.map((bucket) => [bucket.id, 0]))
  const patients = []
  const chargesByPatient = new Map()

  for (const [patientId, lines] of openByPatient) {
    lines.sort((a, b) => a.date - b.date)
    let credit = creditByPatient.get(patientId) ?? 0
    let amount = 0
    let oldestAge = 0
    const openLines = []

    for (const line of lines) {
      const applied = Math.min(credit, line.remaining)
      credit -= applied
      const outstanding = line.remaining - applied
      if (outstanding <= 0.5) continue

      amount += outstanding
      oldestAge = Math.max(oldestAge, line.ageDays)
      byAge[line.bucket] += outstanding
      openLines.push({ ...line, outstanding })
    }

    if (amount <= 0.5) continue

    const patient = patientById.get(patientId)
    const row = {
      id: patientId,
      name: patient?.name ?? 'Patient',
      mobile: patient?.mobile ?? '',
      clinicId: openLines[0]?.clinicId ?? patient?.firstVisitClinic ?? 'noida',
      clinicName: openLines[0]?.clinicName ?? patient?.firstVisitClinicName ?? 'Kinesis',
      amount,
      oldestAge,
      bucket: bucketForAge(oldestAge),
      charges: openLines.length,
    }
    patients.push(row)
    chargesByPatient.set(patientId, openLines)
  }

  patients.sort((a, b) => b.amount - a.amount)
  const total = patients.reduce((sum, row) => sum + row.amount, 0)
  const oldestAge = patients.reduce((max, row) => Math.max(max, row.oldestAge), 0)

  return {
    total,
    patients,
    patientsByPatient: new Map(patients.map((row) => [row.id, row])),
    chargesByPatient,
    byAge,
    oldestAge,
    since,
  }
}

/* --------------------------------------------------------------- receipts */

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export function receiptHtml(payment, branding = {}) {
  const clinic = clinicById.get(payment.clinicId)
  const brandTitle = branding.headerTitle || 'Kinesis Physiocare'
  const brandSub = branding.headerSubtitle || ''
  const items = payment.items?.length ? payment.items : receiptItemsFor(payment)
  const gross = payment.grossAmount ?? payment.amount
  const after = payment.dueAfter
  const rows = items
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.service)}</td>
        <td class="num">${escapeHtml(item.sessions ?? 1)}</td>
        <td class="num">${escapeHtml(formatInr(item.amount))}</td>
      </tr>`
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(payment.receiptNo ?? receiptNoFor(payment))}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px; color: #14141A; font: 14px/1.55 Inter, Arial, sans-serif; background: #fff; }
  .sheet { max-width: 760px; margin: 0 auto; }
  header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 1px solid #E5E5E8; padding-bottom: 20px; }
  h1 { margin: 0; font-size: 20px; letter-spacing: -0.01em; }
  .muted { color: #6E6E73; }
  .right { text-align: right; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 28px 0; }
  .label { color: #6E6E73; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #F0F0F2; text-align: left; }
  th { color: #6E6E73; font-size: 12px; font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .totals { margin-left: auto; margin-top: 18px; width: 280px; }
  .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
  .totals .grand { border-top: 1px solid #E5E5E8; margin-top: 6px; padding-top: 12px; font-weight: 600; font-size: 16px; }
  footer { margin-top: 56px; color: #6E6E73; font-size: 12px; }
</style>
</head>
<body>
  <div class="sheet">
    <header>
      <div>
        <h1>${escapeHtml(brandTitle)}</h1>
        ${brandSub ? `<p class="muted" style="margin:2px 0 0">${escapeHtml(brandSub)}</p>` : ''}
        <p class="muted" style="margin:4px 0 0">${escapeHtml(clinic?.name ?? 'Kinesis')}</p>
        <p class="muted" style="margin:0">${escapeHtml(clinic?.address ?? '')}</p>
      </div>
      <div class="right">
        <p style="margin:0"><strong>Receipt</strong></p>
        <p class="muted" style="margin:4px 0 0">${escapeHtml(payment.receiptNo ?? receiptNoFor(payment))}</p>
        <p class="muted" style="margin:0">${escapeHtml(longDate(payment.date))}</p>
      </div>
    </header>

    <div class="meta">
      <div>
        <p class="label">Patient</p>
        <p style="margin:0"><strong>${escapeHtml(payment.patientName)}</strong></p>
        <p class="muted" style="margin:0">${escapeHtml(payment.patientId)} · ${escapeHtml(payment.mobile ?? '')}</p>
      </div>
      <div>
        <p class="label">Payment</p>
        <p style="margin:0">${escapeHtml(payment.mode)}</p>
        <p class="muted" style="margin:0">Received ${escapeHtml(formatInr(gross))}</p>
      </div>
    </div>

    <table>
      <thead><tr><th>Service</th><th class="num">Sessions</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div><span class="muted">Total</span><span>${escapeHtml(formatInr(items.reduce((sum, item) => sum + item.amount, 0)))}</span></div>
      <div><span class="muted">Amount received</span><span>${escapeHtml(formatInr(gross))}</span></div>
      ${after == null ? '' : `<div><span class="muted">Balance after payment</span><span>${escapeHtml(formatInr(after))}</span></div>`}
      <div class="grand"><span>Paid</span><span>${escapeHtml(formatInr(gross))}</span></div>
    </div>

    ${payment.note ? `<p class="muted" style="margin-top:24px">Note: ${escapeHtml(payment.note)}</p>` : ''}
    <footer>Generated ${escapeHtml(longDate(NOW))} · ${escapeHtml(brandTitle)} · This is a computer-generated receipt.</footer>
  </div>
</body>
</html>`
}
