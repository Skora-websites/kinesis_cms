import {
  NOW,
  appointmentList as engineAppointments,
  dayKey,
  formatInr,
  patients as enginePatients,
  payments as enginePayments,
  prescriptions as enginePrescriptions,
  staff as engineStaff,
} from './engine'
import { clinics as initialClinics } from './data'
import { whatsappState } from './appointments'

/* --------------------------------------------------------------------------
   Admin helpers for the Owner / Admin workspace:
   - Initial staff directory & role visibility matrix
   - WhatsApp templates, daily message volume, ₹0.145/message cost & log
   - Consolidated searchable/filterable activity log
   - Receipt & prescription branding defaults
   -------------------------------------------------------------------------- */

export const WHATSAPP_COST_PER_MESSAGE = 0.145

export const REMINDER_OPTIONS = [
  { value: '12', label: '12 hours before' },
  { value: '24', label: '24 hours before' },
  { value: '48', label: '48 hours before' },
  { value: 'morning', label: 'Morning of visit (08:00)' },
]

export const DEFAULT_BRANDING = {
  headerTitle: 'Kinesis Physiocare',
  headerSubtitle: 'Physiotherapy & Sports Rehabilitation · Reg. UP/MED/2021/4812',
  logoUrl: '',
  logoLabel: 'K',
}

export const ROLE_OPTIONS = [
  { value: 'receptionist', label: 'Receptionist' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'physio', label: 'Physiotherapist' },
  { value: 'manager', label: 'Clinic Manager' },
  { value: 'owner', label: 'Owner / Admin' },
]

export const ROLE_LABELS = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]))

export const ROLE_MODULES = [
  {
    module: "Today's queue & check-in",
    access: { receptionist: true, doctor: true, physio: true, manager: false, owner: false },
  },
  {
    module: 'Patient records (all clinics)',
    access: { receptionist: true, doctor: true, physio: true, manager: true, owner: true },
  },
  {
    module: 'Consultations & prescriptions',
    access: { receptionist: false, doctor: true, physio: false, manager: false, owner: false },
  },
  {
    module: 'Physio sessions & plans',
    access: { receptionist: false, doctor: true, physio: true, manager: false, owner: false },
  },
  {
    module: 'Appointments calendar',
    access: { receptionist: true, doctor: true, physio: true, manager: true, owner: true },
  },
  {
    module: 'Billing, payments & receipts',
    access: { receptionist: true, doctor: false, physio: false, manager: true, owner: true },
  },
  {
    module: 'Single-clinic dashboard',
    access: { receptionist: false, doctor: false, physio: false, manager: true, owner: true },
  },
  {
    module: 'All-clinics consolidated dashboard',
    access: { receptionist: false, doctor: false, physio: false, manager: false, owner: true },
  },
  {
    module: 'Management reports & export',
    access: { receptionist: false, doctor: false, physio: false, manager: true, owner: true },
  },
  {
    module: 'Admin (clinics, staff, WhatsApp, branding)',
    access: { receptionist: false, doctor: false, physio: false, manager: false, owner: true },
  },
]

const ALL_CLINIC_IDS = initialClinics.map((c) => c.id)

const STAFF_PHONES = [
  '+91 98101 22410', '+91 98101 22411', '+91 98101 22412',
  '+91 98102 33104', '+91 98102 33105', '+91 98102 33106',
  '+91 98103 44201', '+91 98103 44202', '+91 98103 44203',
  '+91 98104 55301', '+91 98104 55302', '+91 98104 55303',
  '+91 98105 66401', '+91 98105 66402', '+91 98105 66403',
]

export function buildInitialStaff() {
  const rows = [
    {
      id: 'ST-101',
      name: 'Ananya Rao',
      roleKey: 'owner',
      clinics: [...ALL_CLINIC_IDS],
      phone: STAFF_PHONES[0],
      status: 'Active',
    },
    {
      id: 'ST-102',
      name: 'Rakesh Verma',
      roleKey: 'manager',
      clinics: ['ghaziabad'],
      phone: STAFF_PHONES[1],
      status: 'Active',
    },
    {
      id: 'ST-103',
      name: 'Priya Nair',
      roleKey: 'receptionist',
      clinics: [...ALL_CLINIC_IDS],
      phone: STAFF_PHONES[2],
      status: 'Active',
    },
  ]

  let seq = 104
  for (const [clinicId, group] of Object.entries(engineStaff)) {
    for (const name of group.doctors) {
      rows.push({
        id: `ST-${seq}`,
        name,
        roleKey: 'doctor',
        clinics: [clinicId],
        phone: STAFF_PHONES[seq % STAFF_PHONES.length],
        status: 'Active',
      })
      seq += 1
    }
    for (const name of group.therapists) {
      rows.push({
        id: `ST-${seq}`,
        name,
        roleKey: 'physio',
        clinics: [clinicId],
        phone: STAFF_PHONES[seq % STAFF_PHONES.length],
        status: 'Active',
      })
      seq += 1
    }
  }
  return rows
}

/* ---------------------------------------------------------------- WhatsApp */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function reminderLabel(value) {
  return REMINDER_OPTIONS.find((o) => o.value === value)?.label ?? `${value} hours before`
}

export function whatsappTemplates(reminderTiming = '24') {
  const timingCopy =
    reminderTiming === 'morning'
      ? 'today at 5:00 PM'
      : reminderTiming === '48'
        ? 'in 2 days (Sat 13 Dec, 5:00 PM)'
        : reminderTiming === '12'
          ? 'tonight / tomorrow at 5:00 PM'
          : 'tomorrow at 5:00 PM'

  return [
    {
      id: 'confirmation',
      name: 'Appointment confirmation',
      templateCode: 'kinesis_appt_confirmed_v2',
      approval: 'Approved',
      trigger: 'Sent straight away when a booking is created',
      preview:
        'Hi Meera, your physiotherapy session at Kinesis Noida is confirmed for Fri 12 Dec, 5:00 PM with Sneha Kulkarni. — Kinesis Physiocare',
    },
    {
      id: 'reminder',
      name: 'Reminder',
      templateCode: 'kinesis_appt_reminder_v2',
      approval: 'Approved',
      trigger: `Scheduled ${reminderLabel(reminderTiming).toLowerCase()}`,
      preview: `Reminder: your session at Kinesis Noida is ${timingCopy}. Reply if you need us to move your slot. — Kinesis Physiocare`,
    },
    {
      id: 'rescheduled',
      name: 'Rescheduled',
      templateCode: 'kinesis_appt_moved_v1',
      approval: 'Approved',
      trigger: 'Sent automatically when an appointment is moved',
      preview:
        'Your session at Kinesis Noida has moved to Sat 13 Dec, 11:00 AM with Sneha Kulkarni. Earlier reminder cancelled. — Kinesis Physiocare',
    },
    {
      id: 'otp',
      name: 'Login code',
      templateCode: 'kinesis_portal_otp_v1',
      approval: 'Pending',
      trigger: 'Phase 2 · Patient portal mobile sign-in',
      preview:
        'Your Kinesis Physiocare login code is 482913. Valid for 10 minutes. Do not share this code with anyone.',
    },
  ]
}

const pad2 = (n) => String(n).padStart(2, '0')
const formatMsgTime = (date) =>
  `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}, ${pad2(date.getHours())}:${pad2(date.getMinutes())}`

export function buildWhatsappMetrics({
  appointments = engineAppointments,
  patients = enginePatients,
  overrides = {},
}) {
  const consentMap = new Map(patients.map((p) => [p.id, p.consent !== false]))
  const monthStart = new Date(NOW.getFullYear(), NOW.getMonth(), 1, 0, 0, 0)
  const monthEnd = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), 23, 59, 59, 999)

  // Daily bars for Dec 1..11, 2026
  const dailyMap = new Map()
  for (let d = 1; d <= NOW.getDate(); d += 1) {
    const dt = new Date(NOW.getFullYear(), NOW.getMonth(), d)
    dailyMap.set(dayKey(dt), { label: `${d} ${MONTHS[NOW.getMonth()]}`, value: 0 })
  }

  let monthSentCount = 0
  const log = []

  for (const appt of appointments) {
    if (consentMap.get(appt.patientId) === false) continue

    const state = whatsappState(appt)
    const wasMoved = Boolean(overrides[appt.id]?.date || overrides[appt.id]?.time)
    const inThisMonth = appt.date >= monthStart && appt.date <= monthEnd

    // Count confirmations sent this month
    if (state.confirmation.state === 'Sent' && inThisMonth) {
      monthSentCount += 1
      const bucket = dailyMap.get(appt.dateKey)
      if (bucket) bucket.value += 1
    }
    // Count reminders sent this month
    if (state.reminder.state === 'Sent' && inThisMonth) {
      monthSentCount += 1
      const bucket = dailyMap.get(appt.dateKey)
      if (bucket) bucket.value += 1
    }

    // Include recent (last 3 days) and upcoming bookings in the message log
    const diffDays = (appt.date - NOW) / 86400000
    if (diffDays >= -3 && diffDays <= 5) {
      const confStatus =
        appt.status === 'Cancelled'
          ? 'Cancelled'
          : state.confirmation.state === 'Sent'
            ? 'Sent'
            : 'Scheduled'
      log.push({
        id: `WA-${appt.id}-conf`,
        patientId: appt.patientId,
        patientName: appt.patientName,
        clinicId: appt.clinicId,
        clinicName: appt.clinicName,
        type: wasMoved ? 'Rescheduled' : 'Confirmation',
        date: appt.date,
        time: formatMsgTime(appt.date),
        status: confStatus,
      })

      const remStatus =
        state.reminder.state === 'Cancelled'
          ? 'Cancelled'
          : state.reminder.state === 'Sent'
            ? 'Sent'
            : 'Scheduled'
      log.push({
        id: `WA-${appt.id}-rem`,
        patientId: appt.patientId,
        patientName: appt.patientName,
        clinicId: appt.clinicId,
        clinicName: appt.clinicName,
        type: 'Reminder',
        date: appt.date,
        time: formatMsgTime(appt.date),
        status: remStatus,
      })
    }
  }

  log.sort((a, b) => b.date - a.date)

  return {
    dailySeries: [...dailyMap.values()],
    monthCount: monthSentCount,
    estimatedCost: monthSentCount * WHATSAPP_COST_PER_MESSAGE,
    log: log.slice(0, 40),
  }
}

/* ------------------------------------------------------------- Activity log */

export function buildActivityLog({
  clinics = initialClinics,
  appointments = engineAppointments,
  bookings = [],
  overrides = {},
  extraPayments = [],
  paymentReversals = [],
  signedPrescriptions = [],
  extraSessions = [],
  adminEvents = [],
}) {
  const clinicNameOf = (id) =>
    id === 'all' ? 'All clinics' : clinics.find((c) => c.id === id)?.short ?? id

  const patientNameOf = new Map(enginePatients.map((p) => [p.id, p.name]))
  const events = []

  // Seeded recent clinical + billing events (last 10 days) so the log is rich immediately
  const cutoff = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - 10)

  for (const appt of appointments) {
    if (appt.date < cutoff || appt.date > NOW) continue
    if (appt.type === 'Physiotherapy' && appt.status === 'Completed') {
      events.push({
        id: `act-ses-${appt.id}`,
        user: appt.practitioner,
        role: 'Physiotherapist',
        category: 'Clinical',
        action: 'Logged physiotherapy session',
        record: `${appt.patientName} · ${appt.patientId}`,
        patientId: appt.patientId,
        clinicId: appt.clinicId,
        clinic: clinicNameOf(appt.clinicId),
        date: appt.date,
      })
    } else if (appt.status === 'Completed') {
      events.push({
        id: `act-con-${appt.id}`,
        user: appt.practitioner,
        role: 'Doctor',
        category: 'Clinical',
        action: 'Recorded consultation',
        record: `${appt.patientName} · ${appt.diagnosis ?? appt.patientId}`,
        patientId: appt.patientId,
        clinicId: appt.clinicId,
        clinic: clinicNameOf(appt.clinicId),
        date: appt.date,
      })
    } else if (appt.status === 'Cancelled' || appt.status === 'No-show') {
      events.push({
        id: `act-st-${appt.id}`,
        user: 'Priya Nair',
        role: 'Receptionist',
        category: 'Appointments',
        action: `Marked appointment ${appt.status.toLowerCase()}`,
        record: `${appt.patientName} · ${appt.id}`,
        patientId: appt.patientId,
        clinicId: appt.clinicId,
        clinic: clinicNameOf(appt.clinicId),
        date: appt.date,
      })
    }
  }

  for (const p of enginePayments) {
    if (p.date < cutoff) continue
    const name = patientNameOf.get(p.patientId) ?? p.patientId
    events.push({
      id: `act-pay-${p.id}`,
      user: 'Priya Nair',
      role: 'Receptionist',
      category: 'Billing',
      action: `Recorded payment (${formatInr(p.amount)} · ${p.mode})`,
      record: `${name} · ${p.patientId}`,
      patientId: p.patientId,
      clinicId: p.clinicId,
      clinic: clinicNameOf(p.clinicId),
      date: p.date,
    })
  }

  for (const rx of enginePrescriptions.slice(0, 6)) {
    const name = patientNameOf.get(rx.patientId) ?? rx.patientId
    events.push({
      id: `act-rx-${rx.id}`,
      user: rx.doctor,
      role: 'Doctor',
      category: 'Clinical',
      action: `Signed prescription (${rx.sessions} sessions)`,
      record: `${name} · ${rx.id}`,
      patientId: rx.patientId,
      clinicId: rx.clinicId,
      clinic: clinicNameOf(rx.clinicId),
      date: rx.date,
    })
  }

  // Live session actions
  for (const b of bookings) {
    events.push({
      id: `act-bk-${b.id}`,
      user: 'Priya Nair',
      role: 'Receptionist',
      category: 'Appointments',
      action: `Booked ${b.type.toLowerCase()}`,
      record: `${b.patientName} · ${b.id}`,
      patientId: b.patientId,
      clinicId: b.clinicId,
      clinic: clinicNameOf(b.clinicId),
      date: b.date ?? NOW,
    })
  }

  for (const [id, patch] of Object.entries(overrides)) {
    const appt = appointments.find((a) => a.id === id)
    if (!appt) continue
    events.push({
      id: `act-ov-${id}`,
      user: 'Clinic staff',
      role: 'Staff',
      category: 'Appointments',
      action: patch.status ? `Updated appointment to ${patch.status}` : 'Rescheduled appointment',
      record: `${appt.patientName} · ${appt.id}`,
      patientId: appt.patientId,
      clinicId: appt.clinicId,
      clinic: clinicNameOf(appt.clinicId),
      date: NOW,
    })
  }

  for (const p of extraPayments) {
    events.push({
      id: `act-epay-${p.id}`,
      user: 'Priya Nair',
      role: 'Receptionist',
      category: 'Billing',
      action: `Recorded payment (${formatInr(p.amount)} · ${p.mode})`,
      record: `${p.patientName} · ${p.receiptNo}`,
      patientId: p.patientId,
      clinicId: p.clinicId,
      clinic: clinicNameOf(p.clinicId),
      date: p.date ?? NOW,
    })
  }

  for (const rv of paymentReversals) {
    events.push({
      id: `act-rv-${rv.id}`,
      user: rv.actor ?? 'Staff',
      role: 'Billing',
      category: 'Billing',
      action: `Reversed payment (${formatInr(rv.amount)})`,
      record: `${rv.patientName} · ${rv.reason}`,
      patientId: rv.patientId,
      clinicId: rv.clinicId,
      clinic: clinicNameOf(rv.clinicId),
      date: rv.date ?? NOW,
    })
  }

  for (const rx of signedPrescriptions) {
    events.push({
      id: `act-srx-${rx.appointmentId}-${rx.version}`,
      user: rx.doctor ?? 'Doctor',
      role: 'Doctor',
      category: 'Clinical',
      action: `Signed prescription v${rx.version}`,
      record: `${rx.patientName} · ${rx.patientId}`,
      patientId: rx.patientId,
      clinicId: rx.clinicId,
      clinic: clinicNameOf(rx.clinicId),
      date: rx.signedAt ?? NOW,
    })
  }

  for (const s of extraSessions) {
    events.push({
      id: `act-eses-${s.id}`,
      user: s.therapist ?? 'Physiotherapist',
      role: 'Physiotherapist',
      category: 'Clinical',
      action: 'Logged physiotherapy session',
      record: `${s.patientName} · ${s.patientId}`,
      patientId: s.patientId,
      clinicId: s.clinicId,
      clinic: clinicNameOf(s.clinicId),
      date: s.date ?? NOW,
    })
  }

  for (const ev of adminEvents) {
    events.push({
      ...ev,
      clinic: clinicNameOf(ev.clinicId ?? 'all'),
    })
  }

  return events
    .sort((a, b) => b.date - a.date)
    .slice(0, 80)
    .map((ev) => ({
      ...ev,
      timeLabel: formatMsgTime(ev.date),
    }))
}
