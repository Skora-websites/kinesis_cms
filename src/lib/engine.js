import { clinics } from './data'

/* --------------------------------------------------------------------------
   Seeded data engine.
   One deterministic source for the whole prototype: same numbers on every
   reload, 12 months of activity for the 3 clinics, ending on the demo date.
   -------------------------------------------------------------------------- */

export const NOW = new Date(2026, 11, 11, 11, 30, 0)
export const YEAR_START = new Date(2026, 0, 1, 0, 0, 0)
export const HORIZON = new Date(2026, 11, 25, 0, 0, 0)
export const DEMO_MONTH = 'December 2026'

function mulberry32(seed) {
  let a = seed
  return function next() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = mulberry32(20261211)
const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (list) => list[Math.floor(rnd() * list.length)]
const chance = (p) => rnd() < p
const between = (a, b) => a + rnd() * (b - a)

function weighted(pairs) {
  const total = pairs.reduce((sum, [, w]) => sum + w, 0)
  let r = rnd() * total
  for (const [value, w] of pairs) {
    r -= w
    if (r <= 0) return value
  }
  return pairs[pairs.length - 1][0]
}

const pad = (n) => String(n).padStart(2, '0')
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dateKey = dayKey

export const formatInr = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0))

export function formatCompactInr(value) {
  const v = Math.abs(value || 0)
  if (v >= 10000000) return `₹${(value / 10000000).toFixed(v >= 100000000 ? 0 : 1)}Cr`
  if (v >= 100000) return `₹${(value / 100000).toFixed(v >= 1000000 ? 0 : 1)}L`
  if (v >= 1000) return `₹${Math.round(value / 1000)}k`
  return `₹${Math.round(value)}`
}

export const compactNumber = (value) => {
  const v = Math.abs(value || 0)
  if (v >= 10000000) return `${(value / 10000000).toFixed(1)}Cr`
  if (v >= 100000) return `${(value / 100000).toFixed(1)}L`
  if (v >= 1000) return `${(value / 1000).toFixed(v >= 10000 ? 0 : 1)}k`
  return `${Math.round(value)}`
}

/* ------------------------------------------------------------------ people */

const NAMES = [
  'Aarav Sharma', 'Meera Iyer', 'Kabir Malhotra', 'Divya Patel', 'Rahul Verma',
  'Isha Bansal', 'Aditya Joshi', 'Neha Chauhan', 'Siddharth Reddy', 'Kavya Menon',
  'Manish Agarwal', 'Pooja Desai', 'Nikhil Saxena', 'Ritika Bhatt', 'Harpreet Kaur',
  'Farhan Qureshi', 'Lakshmi Pillai', 'Gaurav Yadav', 'Tanvi Shah', 'Amit Trivedi',
  'Shreya Ghosh', 'Vivek Ranjan', 'Nandini Bose', 'Yash Thakur', 'Ayesha Khan',
  'Deepak Chauhan', 'Riya Kapoor', 'Saurabh Jain', 'Anjali Menon', 'Kunal Bhatia',
  'Meghna Roy', 'Sanjay Pillai', 'Tanya Sethi', 'Omkar Deshmukh', 'Aditi Ranganathan',
  'Rohit Sondhi', 'Prerna Mangal', 'Irfan Sheikh', 'Bhavna Kulkarni', 'Tejas Naik',
]

const MOBILE_PREFIXES = ['9810', '9891', '9930', '9873', '9717', '9540', '9953', '9311', '9650', '8826']

export const staff = {
  noida: {
    doctors: ['Dr. Arjun Mehta', 'Dr. Reshma Iyer'],
    therapists: ['Sneha Kulkarni', 'Vikram Rathi'],
  },
  ghaziabad: {
    doctors: ['Dr. Kunal Bhatt', 'Dr. Shalini Rao'],
    therapists: ['Pooja Negi', 'Imran Qureshi'],
  },
  delhi: {
    doctors: ['Dr. Nandita Sen', 'Dr. Faraz Khan'],
    therapists: ['Ritu Chawla', 'Aditya Menon'],
  },
}

export const practitioners = Object.values(staff).flatMap((s) => [...s.doctors, ...s.therapists])

export const appointmentTypes = ['Consultation', 'Physiotherapy', 'Follow-up', 'Assessment']

const DIAGNOSES = [
  'Knee osteoarthritis',
  'Low back pain',
  'Frozen shoulder',
  'Post-operative ACL recovery',
  'Cervical spondylosis',
  'Ankle sprain',
  'Sciatica',
  'Tennis elbow',
]

const MODES = ['UPI', 'Card', 'Cash']

/* ---------------------------------------------------------------- patients */

export const patients = NAMES.map((name, i) => {
  const clinic = clinics[i % 3]
  const digits = String(100000 + i * 1373).slice(0, 6)
  // Every fourth patient registered in Sep–Dec 2026, so new-patient numbers move.
  const RECENT_DAYS_AGO = [3, 9, 16, 24, 31, 39, 47, 55, 62, 71]
  const registeredAt = new Date(2026, 11, 10)
  registeredAt.setDate(
    registeredAt.getDate() - (i % 4 === 0 ? RECENT_DAYS_AGO[i / 4] : rint(90, 520))
  )
  return {
    id: `KP-${1001 + i}`,
    name,
    mobile: `+91 ${MOBILE_PREFIXES[i % MOBILE_PREFIXES.length]} ${digits.slice(0, 3)} ${digits.slice(3)}`,
    firstVisitClinic: clinic.id,
    firstVisitClinicName: clinic.name,
    dob: `${1958 + (i % 40)}-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
    registeredAt,
    consent: i % 9 !== 0,
  }
})

// Two records were made twice at the front desk: same mobile, different name.
export const duplicatePairs = [
  { primaryId: patients[3].id, duplicateId: patients[7].id, reason: 'Same mobile number' },
  { primaryId: patients[18].id, duplicateId: patients[26].id, reason: 'Same mobile number' },
]

for (const pair of duplicatePairs) {
  const primary = patients.find((p) => p.id === pair.primaryId)
  const duplicate = patients.find((p) => p.id === pair.duplicateId)
  duplicate.mobile = primary.mobile
  duplicate.possibleDuplicateOf = primary.id
}

const patientById = new Map(patients.map((p) => [p.id, p]))

/* ------------------------------------------------------------------- diary */

const HOURS = [
  [9, 10], [10, 14], [11, 12], [12, 9], [13, 5],
  [16, 7], [17, 13], [18, 14], [19, 8], [20, 4],
]

const WEEKDAY_FACTOR = [0.14, 1.05, 1.16, 1.12, 1.1, 1.0, 0.96] // Sun..Sat
const MONTH_FACTOR = [0.94, 0.96, 1.0, 1.02, 0.97, 0.99, 1.01, 1.0, 1.02, 1.05, 1.08, 1.16]
const CLINIC_FACTOR = { noida: 1.16, ghaziabad: 0.96, delhi: 0.9 }

const TYPE_WEIGHTS = [
  ['Physiotherapy', 46],
  ['Consultation', 28],
  ['Follow-up', 17],
  ['Assessment', 9],
]

const FEE = {
  Consultation: [900, 1200],
  'Follow-up': [700, 900],
  Physiotherapy: [600, 900],
  Assessment: [500, 600],
}

const startOfToday = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate())

export const appointments = []

let apptSeq = 9100

for (let day = new Date(YEAR_START); day <= HORIZON; day.setDate(day.getDate() + 1)) {
  const current = new Date(day)
  const weekday = current.getDay()
  const month = current.getMonth()
  const isToday = dayKey(current) === dayKey(startOfToday)

  for (const clinic of clinics) {
    const base = 5 * CLINIC_FACTOR[clinic.id] * WEEKDAY_FACTOR[weekday] * MONTH_FACTOR[month]
    const load = Math.max(0, Math.round(base * between(0.72, 1.3)))

    for (let i = 0; i < load; i += 1) {
      const hour = weighted(HOURS)
      const minute = pick([0, 0, 15, 30, 30, 45])
      const type = weighted(TYPE_WEIGHTS)
      const [feeMin, feeMax] = FEE[type]
      const amount = Math.round(between(feeMin, feeMax) / 50) * 50
      const at = new Date(current.getFullYear(), current.getMonth(), current.getDate(), hour, minute)

      let status
      if (at < startOfToday) {
        status = weighted([['Completed', 86], ['No-show', 8], ['Cancelled', 6]])
      } else if (isToday) {
        if (hour < 11) status = weighted([['Completed', 82], ['No-show', 6], ['Cancelled', 12]])
        else if (hour <= 12) status = weighted([['Checked in', 45], ['Completed', 25], ['Booked', 30]])
        else status = weighted([['Booked', 78], ['Cancelled', 8], ['Checked in', 14]])
      } else {
        status = weighted([['Booked', 94], ['Cancelled', 6]])
      }

      apptSeq += 1
      appointments.push({
        id: `AP-${apptSeq}`,
        clinicId: clinic.id,
        clinicName: clinic.name,
        date: at,
        dateKey: dateKey(at),
        time: `${pad(hour)}:${pad(minute)}`,
        hour,
        weekday,
        month,
        type,
        amount,
        status,
        confirmed: chance(0.88),
        patientId: null,
      })
    }
  }
}

appointments.sort((a, b) => a.date - b.date)

/* ------------------------------------------------- link patients to the diary */

const sessionIndexByPatient = new Map()
const physioIndexByPatient = new Map()
// Doctors share a clinic's list in turn, so each one gets a similar day.
const doctorTurn = { noida: 0, ghaziabad: 0, delhi: 0 }

for (const appt of appointments) {
  const clinicStaff = staff[appt.clinicId]

  if (appt.type === 'Physiotherapy') {
    const patient = pick(patients)
    appt.patientId = patient.id
    appt.practitioner = pick(clinicStaff.therapists)

    const physioIndex = physioIndexByPatient.get(patient.id) ?? 0
    physioIndexByPatient.set(patient.id, physioIndex + 1)
    appt.sessionNumber = physioIndex + 1

    if (appt.status === 'Completed') {
      const index = sessionIndexByPatient.get(patient.id) ?? 0
      sessionIndexByPatient.set(patient.id, index + 1)
      // Pain falls across each 8–11 session plan, then a new plan starts.
      const planLength = 8 + (Number(patient.id.slice(3)) % 4)
      const inPlan = index % planLength
      const painBefore = Math.max(1, Math.min(10, Math.round(8.2 - inPlan * 0.6 + between(-0.5, 0.5))))
      const painAfter = Math.max(0, painBefore - rint(0, 2))
      appt.painBefore = painBefore
      appt.painAfter = painAfter
      appt.progress = Math.max(1, Math.min(5, 2 + Math.round(inPlan / 3)))
    }
  } else {
    const patient = pick(patients)
    appt.patientId = patient.id
    appt.practitioner =
      clinicStaff.doctors[doctorTurn[appt.clinicId]++ % clinicStaff.doctors.length]
    appt.diagnosis = pick(DIAGNOSES)
  }
}

/* --------------------------------------------- a fuller diary for one doctor */

// Dr. Arjun Mehta's clinic-A list was under-filled by the random draw. Add the
// rest of his day so the doctor role has a realistic queue.
const todayKeyForExtras = dayKey(startOfToday)
const takenToday = new Set(
  appointments
    .filter((a) => a.dateKey === todayKeyForExtras && a.clinicId === 'noida')
    .map((a) => a.patientId)
)
const freePatients = patients.filter((p) => !takenToday.has(p.id))
const doctorExtras = [
  ['09:15', 'Consultation', 'Completed', 'Low back pain'],
  ['09:45', 'Follow-up', 'Completed', 'Knee osteoarthritis'],
  ['10:15', 'Consultation', 'Completed', 'Frozen shoulder'],
  ['11:15', 'Follow-up', 'Completed', 'Sciatica'],
  ['11:45', 'Follow-up', 'Checked in', 'Cervical spondylosis'],
  ['12:30', 'Assessment', 'Booked', 'Ankle sprain'],
  ['14:30', 'Consultation', 'Booked', 'Tennis elbow'],
  ['16:00', 'Follow-up', 'Booked', 'Post-operative ACL recovery'],
  ['18:15', 'Consultation', 'Booked', 'Knee osteoarthritis'],
]

doctorExtras.forEach(([time, type, status, diagnosis], i) => {
  const patient = freePatients[i % freePatients.length]
  const [hour, minute] = time.split(':').map(Number)
  apptSeq += 1
  appointments.push({
    id: `AP-${apptSeq}`,
    clinicId: 'noida',
    clinicName: clinics[0].name,
    date: new Date(2026, 11, 11, hour, minute),
    dateKey: todayKeyForExtras,
    time,
    hour,
    weekday: 5,
    month: 11,
    type,
    amount: 900,
    status,
    confirmed: true,
    patientId: patient.id,
    practitioner: 'Dr. Arjun Mehta',
    diagnosis,
  })
})

/* ------------------------------------------------- a full therapy list today */

const takenAfterDoctor = new Set(
  appointments
    .filter((a) => a.dateKey === todayKeyForExtras && a.clinicId === 'noida')
    .map((a) => a.patientId)
)
const therapyPatients = patients.filter((p) => !takenAfterDoctor.has(p.id))
const physioCount = (patientId) =>
  appointments.filter((a) => a.patientId === patientId && a.type === 'Physiotherapy').length
const physioExtras = [
  ['09:00', 'Completed', 6, 3, 4],
  ['10:00', 'Completed', 5, 4, 3],
  ['11:00', 'Completed', 7, 5, 3],
  ['11:45', 'Checked in', null, null, null],
  ['13:00', 'Booked', null, null, null],
  ['15:00', 'Booked', null, null, null],
  ['16:30', 'Booked', null, null, null],
  ['17:30', 'Booked', null, null, null],
]

physioExtras.forEach(([time, status, before, after, progress], i) => {
  const patient = therapyPatients[i % therapyPatients.length]
  const [hour, minute] = time.split(':').map(Number)
  apptSeq += 1
  const row = {
    id: `AP-${apptSeq}`,
    clinicId: 'noida',
    clinicName: clinics[0].name,
    date: new Date(2026, 11, 11, hour, minute),
    dateKey: todayKeyForExtras,
    time,
    hour,
    weekday: 5,
    month: 11,
    type: 'Physiotherapy',
    amount: 750,
    status,
    confirmed: true,
    patientId: patient.id,
    practitioner: 'Sneha Kulkarni',
    sessionNumber: physioCount(patient.id) + 1,
  }
  if (before != null) {
    row.painBefore = before
    row.painAfter = after
    row.progress = progress
  }
  appointments.push(row)
})

appointments.sort((a, b) => a.date - b.date)

export const appointmentList = appointments.map((a) => {
  const patient = patientById.get(a.patientId)
  return {
    ...a,
    patientName: patient.name,
    mobile: patient.mobile,
    patientId: patient.id,
  }
})

// A few of today's bookings still have no WhatsApp confirmation.
const todayKeyString = dayKey(NOW)
appointmentList
  .filter((a) => a.dateKey === todayKeyString && a.status === 'Booked')
  .forEach((a, i) => {
    if (i % 3 === 0) a.confirmed = false
  })

/* -------------------------------------------------- sessions, consultations */

export const sessions = appointmentList
  .filter((a) => a.type === 'Physiotherapy' && a.painBefore != null)
  .map((a) => ({
    id: `PS-${a.id.slice(3)}`,
    appointmentId: a.id,
    patientId: a.patientId,
    patientName: a.patientName,
    clinicId: a.clinicId,
    therapist: a.practitioner,
    date: a.date,
    dateKey: a.dateKey,
    painBefore: a.painBefore,
    painAfter: a.painAfter,
    progress: a.progress,
    status: 'Completed',
  }))

export const consultations = appointmentList
  .filter((a) => a.type === 'Consultation' || a.type === 'Follow-up')
  .map((a) => ({
    id: `CS-${a.id.slice(3)}`,
    appointmentId: a.id,
    patientId: a.patientId,
    patientName: a.patientName,
    clinicId: a.clinicId,
    doctor: a.practitioner,
    date: a.date,
    dateKey: a.dateKey,
    status: a.status,
    diagnosis: a.diagnosis,
    type: a.type,
  }))

/* ------------------------------------------------------- treatment plans */

const sessionsByPatient = new Map()
for (const s of sessions) {
  if (!sessionsByPatient.has(s.patientId)) sessionsByPatient.set(s.patientId, [])
  sessionsByPatient.get(s.patientId).push(s)
}

export const prescriptions = []
export const plans = []

for (const patient of patients) {
  const done = sessionsByPatient.get(patient.id) ?? []
  const completed = done.length
  // The plan on record is the current cycle, not the whole year.
  const prescribed = 8 + (Number(patient.id.slice(3)) % 4)
  const completedInPlan = completed ? ((completed - 1) % prescribed) + 1 : 0
  const frequency = pick([2, 3])
  const first = done[0]
  const plan = {
    id: `PL-${patient.id.slice(3)}`,
    patientId: patient.id,
    patientName: patient.name,
    clinicId: first?.clinicId ?? patient.firstVisitClinic,
    doctor: pick(staff[first?.clinicId ?? patient.firstVisitClinic].doctors),
    startDate: first?.date ?? new Date(2026, 10, 1),
    prescribed,
    completed: Math.min(completedInPlan, prescribed),
    frequency,
    status: completedInPlan >= prescribed ? 'Completed' : 'Active',
    diagnosis: pick(DIAGNOSES),
  }
  plans.push(plan)
  prescriptions.push({
    id: `RX-${patient.id.slice(3)}`,
    patientId: patient.id,
    doctor: plan.doctor,
    clinicId: plan.clinicId,
    date: plan.startDate,
    sessions: plan.prescribed,
    frequency,
    planId: plan.id,
  })
}

/* ------------------------------------------------------- charges, payments */

export const charges = []
export const payments = []

let chargeSeq = 5000
for (const appt of appointmentList) {
  if (appt.status === 'Cancelled' || appt.status === 'Booked') continue
  if (appt.date > NOW) continue

  chargeSeq += 1
  const charge = {
    id: `CH-${chargeSeq}`,
    appointmentId: appt.id,
    patientId: appt.patientId,
    clinicId: appt.clinicId,
    date: appt.date,
    amount: appt.amount,
    type: appt.type,
  }
  charges.push(charge)

  const paidNow = appt.status === 'Completed' ? chance(0.95) : chance(0.3)
  if (paidNow) {
    payments.push({
      id: `PM-${chargeSeq}`,
      chargeId: charge.id,
      patientId: appt.patientId,
      clinicId: appt.clinicId,
      date: appt.date,
      amount: appt.amount,
      mode: weighted([['UPI', 55], ['Card', 27], ['Cash', 18]]),
    })
  }
}

/* ------------------------------------------------------------------ lookup */

export const clinicsById = Object.fromEntries(clinics.map((c) => [c.id, c]))

export const dataEngine = {
  now: NOW,
  patients,
  appointments: appointmentList,
  sessions,
  consultations,
  prescriptions,
  plans,
  charges,
  payments,
  staff,
  modes: MODES,
  diagnoses: DIAGNOSES,
  lastUpdated: new Date(2026, 11, 11, 11, 28, 0),
}
