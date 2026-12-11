import {
  NOW,
  appointmentList,
  charges as allCharges,
  consultations as allConsultations,
  formatInr,
  payments as allPayments,
  plans as allPlans,
  prescriptions as allPrescriptions,
  sessions as allSessions,
} from './engine'

const SESSION_NOTES = [
  'Ultrasound and knee mobilisation. Tolerated well.',
  'Strengthening exercises, 3 sets. Mild soreness after.',
  'Manual therapy and gait retraining.',
  'Progressed to band work. No pain during the session.',
  'Home exercise review and posture correction.',
  'Soft tissue release, then balance work.',
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function whatsappFor(appt) {
  const confirmation = appt.confirmed === false ? 'Not sent' : 'Sent'
  let reminder = 'Scheduled'
  if (appt.status === 'Cancelled') reminder = 'Cancelled'
  else if (appt.date < NOW) reminder = confirmation === 'Sent' ? 'Sent' : 'Not sent'
  return { confirmation, reminder }
}

export function buildProfile(
  patient,
  aliases,
  {
    bookings = [],
    extraPayments = [],
    extraPrescriptions = [],
    extraSessions = [],
    overrides = {},
    reversals = [],
  } = {}
) {
  const has = (id) => aliases.has(id)
  const withOverride = (a) => (overrides[a.id] ? { ...a, ...overrides[a.id] } : a)
  const patientReversals = reversals.filter((row) => has(row.patientId))
  const reversedPaymentIds = new Set(patientReversals.map((row) => row.paymentId))

  const appointments = [
    ...appointmentList.filter((a) => has(a.patientId)).map(withOverride),
    ...bookings.filter((b) => has(b.patientId)),
  ].sort((a, b) => b.date - a.date)

  const consultations = allConsultations
    .filter((c) => has(c.patientId))
    .sort((a, b) => b.date - a.date)

  const localSessions = extraSessions.filter((s) => has(s.patientId))
  const sessions = [...allSessions.filter((s) => has(s.patientId)), ...localSessions].sort(
    (a, b) => b.date - a.date
  )

  const plans = allPlans.filter((p) => has(p.patientId))
  const basePlan = plans.find((p) => p.status === 'Active') ?? plans[0] ?? null
  // Sessions logged at the clinic today move the plan forward before the engine reloads.
  const plan = basePlan
    ? {
        ...basePlan,
        completed: Math.min(basePlan.prescribed, basePlan.completed + localSessions.length),
        status:
          basePlan.completed + localSessions.length >= basePlan.prescribed
            ? 'Completed'
            : basePlan.status,
      }
    : null

  const charges = allCharges.filter((c) => has(c.patientId)).sort((a, b) => b.date - a.date)
  const seededPayments = allPayments.filter((p) => has(p.patientId))
  const counterPayments = extraPayments.filter((p) => has(p.patientId))
  const payments = [...seededPayments, ...counterPayments].sort((a, b) => b.date - a.date)

  const settled = new Set(
    seededPayments.filter((p) => !reversedPaymentIds.has(p.id)).map((p) => p.chargeId).filter(Boolean)
  )
  const unpaid = charges.filter((c) => !settled.has(c.id)).sort((a, b) => a.date - b.date)

  // Money taken at the front desk settles the oldest open charges first.
  const counterNet = counterPayments.reduce((sum, p) => {
    const reversed = patientReversals
      .filter((row) => row.paymentId === p.id)
      .reduce((total, row) => total + row.amount, 0)
    return sum + Math.max(0, p.amount - reversed)
  }, 0)
  let credit = counterNet
  for (const charge of unpaid) {
    if (credit < charge.amount) break
    settled.add(charge.id)
    credit -= charge.amount
  }

  const due = Math.max(
    0,
    unpaid.filter((c) => !settled.has(c.id)).reduce((sum, c) => sum + c.amount, 0) - credit
  )
  const paid =
    payments.reduce((sum, p) => sum + p.amount, 0) -
    patientReversals.reduce((sum, row) => sum + row.amount, 0)

  const basePrescriptions = allPrescriptions.filter((p) => has(p.patientId))
  const signedHere = extraPrescriptions.filter((rx) => has(rx.patientId))
  const prescriptions = [
    ...basePrescriptions.map((rx) => ({ ...rx, version: 1 })),
    ...signedHere,
  ]
  // Without a signed prescription from the doctor, show the revised copy on record.
  if (!signedHere.length && basePrescriptions.length && consultations.length >= 2) {
    const rx = basePrescriptions[0]
    prescriptions.push({
      ...rx,
      id: `${rx.id}-v2`,
      version: 2,
      date: consultations[1].date,
      sessions: rx.sessions + 2,
      revised: true,
    })
  }
  prescriptions.sort((a, b) => b.date - a.date || b.version - a.version)

  // The plan in the engine is the current cycle, so only its own sessions are charted.
  const cycleCount = plan ? Math.max(1, plan.completed) : 10
  const cycle = sessions.slice(0, cycleCount).reverse()

  const pain = cycle.map((s) => ({
    label: `${s.date.getDate()} ${MONTHS[s.date.getMonth()]}`,
    value: s.painBefore,
  }))

  const progress = cycle.map((s, i) => ({
    label: `${i + 1}`,
    value: s.progress,
  }))

  const clinicCounts = new Map()
  for (const appt of appointments) {
    clinicCounts.set(appt.clinicId, (clinicCounts.get(appt.clinicId) ?? 0) + 1)
  }
  const visitsByClinic = [...clinicCounts.entries()].map(([id, value]) => ({
    id,
    label: { noida: 'Noida', ghaziabad: 'Ghaziabad', delhi: 'Delhi' }[id] ?? id,
    value,
  }))

  const nextSession =
    [...appointments]
      .filter((a) => a.date > NOW && ['Booked', 'Checked in'].includes(a.status))
      .sort((a, b) => a.date - b.date)[0] ?? null

  const timeline = [
    ...appointments.map((a) => ({
      id: `t-${a.id}`,
      date: a.date,
      kind: 'appointment',
      title: `${a.type} · ${a.status}`,
      detail: a.practitioner,
      clinicId: a.clinicId,
    })),
    ...consultations.map((c) => ({
      id: `t-${c.id}`,
      date: c.date,
      kind: 'consultation',
      title: 'Consultation recorded',
      detail: `${c.diagnosis} · ${c.doctor}`,
      clinicId: c.clinicId,
    })),
    ...payments.map((p) => ({
      id: `t-${p.id}`,
      date: p.date,
      kind: 'payment',
      title: `Payment ${formatInr(p.amount)}`,
      detail: `Paid by ${p.mode}`,
      clinicId: p.clinicId,
    })),
    ...patientReversals.map((row) => ({
      id: `t-${row.id}`,
      date: row.date,
      kind: 'payment',
      title: `Payment reversed ${formatInr(row.amount)}`,
      detail: row.reason,
      clinicId: row.clinicId,
    })),
    ...prescriptions.map((rx) => ({
      id: `t-${rx.id}`,
      date: rx.date,
      kind: 'prescription',
      title: `Prescription v${rx.version} signed`,
      detail: `${rx.sessions} sessions · ${rx.frequency} per week`,
      clinicId: rx.clinicId,
    })),
  ]
    .sort((a, b) => b.date - a.date)
    .slice(0, 16)

  const activity = [
    ...consultations.map((c) => ({
      id: `a-${c.id}`,
      actor: c.doctor,
      action: 'Recorded a consultation',
      detail: c.diagnosis,
      date: c.date,
      clinicId: c.clinicId,
    })),
    ...sessions.map((s) => ({
      id: `a-${s.id}`,
      actor: s.therapist,
      action: 'Added a session note',
      detail: `Pain ${s.painBefore} → ${s.painAfter}`,
      date: s.date,
      clinicId: s.clinicId,
    })),
    ...payments.map((p) => ({
      id: `a-${p.id}`,
      actor: 'Priya Nair',
      action: 'Recorded a payment',
      detail: `${formatInr(p.amount)} by ${p.mode}`,
      date: p.date,
      clinicId: p.clinicId,
    })),
    ...patientReversals.map((row) => ({
      id: `a-${row.id}`,
      actor: row.actor ?? 'Front desk',
      action: 'Reversed a payment',
      detail: `${formatInr(row.amount)} · ${row.reason}`,
      date: row.date,
      clinicId: row.clinicId,
    })),
    ...prescriptions.map((rx) => ({
      id: `a-${rx.id}`,
      actor: rx.doctor,
      action: `Signed prescription v${rx.version}`,
      detail: `${rx.sessions} sessions prescribed`,
      date: rx.date,
      clinicId: rx.clinicId,
    })),
    {
      id: 'a-register',
      actor: 'Priya Nair',
      action: 'Registered the patient',
      detail: patient.firstVisitClinicName,
      date: patient.registeredAt,
      clinicId: patient.firstVisitClinic,
    },
  ]
    .sort((a, b) => b.date - a.date)
    .slice(0, 24)

  const monthly = []
  for (let i = 5; i >= 0; i -= 1) {
    const cursor = new Date(NOW.getFullYear(), NOW.getMonth() - i, 1)
    const value = payments
      .filter(
        (p) =>
          p.date.getMonth() === cursor.getMonth() && p.date.getFullYear() === cursor.getFullYear()
      )
      .reduce((sum, p) => sum + p.amount, 0)
    monthly.push({ label: MONTHS[cursor.getMonth()], value })
  }

  return {
    appointments,
    consultations,
    sessions,
    prescriptions,
    plan,
    charges,
    payments,
    reversedPaymentIds,
    due,
    paid,
    settled,
    pain,
    progress,
    visitsByClinic,
    nextSession,
    timeline,
    activity,
    monthly,
    cycle,
  }
}

export function sessionNote(session) {
  if (session.notes?.trim()) return session.notes.trim()
  return SESSION_NOTES[Number(session.id.replace(/\D/g, '')) % SESSION_NOTES.length]
}
