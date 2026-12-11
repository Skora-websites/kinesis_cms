import { clinics } from './data'
import { NOW, staff } from './engine'

/* --------------------------------------------------------------------------
   Appointments module helpers.
   Shared by the day/week/list views, the booking modal and the drawer, so the
   same slot maths and WhatsApp wording is used everywhere.
   -------------------------------------------------------------------------- */

export const DAY_START = 8 * 60
export const DAY_END = 20 * 60
export const SLOT_MINUTES = 15
export const SLOT_COUNT = (DAY_END - DAY_START) / SLOT_MINUTES
export const ROW_HEIGHT = 18
export const DAY_HEIGHT = SLOT_COUNT * ROW_HEIGHT

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Roles that work from one clinic (and, for clinicians, one diary).
export const ROLE_SCOPE = {
  doctor: { clinicId: 'noida', practitioner: 'Dr. Arjun Mehta' },
  physio: { clinicId: 'noida', practitioner: 'Sneha Kulkarni' },
  manager: { clinicId: 'ghaziabad' },
}

export const VISIT_TYPES = [
  { value: 'Consultation', label: 'Consultation', type: 'Consultation' },
  { value: 'Physio session', label: 'Physio session', type: 'Physiotherapy' },
  { value: 'Follow-up', label: 'Follow-up', type: 'Follow-up' },
]

export function visitLabel(type) {
  return type === 'Physiotherapy' ? 'Physio session' : type
}

export function typeForVisit(value) {
  return VISIT_TYPES.find((v) => v.value === value)?.type ?? value
}

export function durationFor(type) {
  return type === 'Physiotherapy' ? 45 : 30
}

export const STATUS_STYLE = {
  Booked: {
    block: 'bg-[#EAF0FC] text-[#173A78] border-[#2A5BB5] hover:bg-[#E1EAFB]',
    dot: '#2A5BB5',
  },
  'Checked in': {
    block: 'bg-[#E4F3EA] text-[#125638] border-[#2E9E77] hover:bg-[#DAEEE3]',
    dot: '#2E9E77',
  },
  Waiting: {
    block: 'bg-[#FBEFDC] text-[#71470B] border-[#A97219] hover:bg-[#F8E8CE]',
    dot: '#A97219',
  },
  Completed: {
    block: 'bg-[#EFEFF2] text-[#414148] border-[#8A8A90] hover:bg-[#E8E8EC]',
    dot: '#7C7C84',
  },
  Cancelled: {
    block: 'bg-[#FBE7E7] text-[#8A2424] border-[#C76A6A] hover:bg-[#F8DDDD]',
    dot: '#C76A6A',
  },
  'No-show': {
    block: 'bg-[#FBE7E7] text-[#8A2424] border-[#B23A3A] hover:bg-[#F8DDDD]',
    dot: '#B23A3A',
  },
}

/* ------------------------------------------------------------------ people */

export const allPractitioners = Object.entries(staff).flatMap(([clinicId, list]) => [
  ...list.doctors.map((name) => ({
    name,
    clinicId,
    clinicName: clinics.find((c) => c.id === clinicId)?.name ?? clinicId,
    role: 'Doctor',
  })),
  ...list.therapists.map((name) => ({
    name,
    clinicId,
    clinicName: clinics.find((c) => c.id === clinicId)?.name ?? clinicId,
    role: 'Physio',
  })),
])

export function practitionersFor(clinicId) {
  return clinicId === 'all'
    ? allPractitioners
    : allPractitioners.filter((p) => p.clinicId === clinicId)
}

export function practitionerMeta(name) {
  return allPractitioners.find((p) => p.name === name) ?? {
    name,
    clinicId: 'noida',
    clinicName: 'Clinic A – Noida',
    role: 'Practitioner',
  }
}

export function effectiveClinic(roleKey, clinicId) {
  return ROLE_SCOPE[roleKey]?.clinicId ?? clinicId ?? 'all'
}

export function clinicName(clinicId) {
  return clinicId === 'all'
    ? 'All clinics'
    : clinics.find((c) => c.id === clinicId)?.name ?? 'Clinic'
}

export function clinicShortName(clinicId) {
  return clinicId === 'all'
    ? 'All clinics'
    : clinics.find((c) => c.id === clinicId)?.short ?? 'Clinic'
}

/* -------------------------------------------------------------------- time */

const pad = (n) => String(n).padStart(2, '0')

export function minutesFromTime(time) {
  const [h, m] = String(time ?? '08:00').split(':').map(Number)
  return h * 60 + m
}

export function timeFromMinutes(minutes) {
  const m = Math.max(0, Math.min(23 * 60 + 45, Math.round(minutes / SLOT_MINUTES) * SLOT_MINUTES))
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

export function startMinutes(appt) {
  return appt.time != null ? minutesFromTime(appt.time) : appt.date.getHours() * 60 + appt.date.getMinutes()
}

export function endMinutes(appt) {
  return startMinutes(appt) + durationFor(appt.type)
}

export function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA
}

export function slotOptions() {
  return Array.from({ length: SLOT_COUNT }, (_, i) => timeFromMinutes(DAY_START + i * SLOT_MINUTES))
}

export function hourSlots() {
  return Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START / 60 + i)
}

export function combineDateTime(date, minutes) {
  const d = new Date(date)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60)
}

export function dateFromKey(key) {
  const [y, m, d] = String(key).split('-').map(Number)
  return new Date(y, m - 1, d)
}

/* ------------------------------------------------------------------- dates */

export function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n)
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

// Monday-based week, matching the rest of the clinic reporting.
export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  return addDays(d, -((d.getDay() + 6) % 7))
}

export function weekDays(date) {
  const start = startOfWeek(date)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function dateKeyOf(date) {
  return keyOf(date)
}

export function formatDate(date) {
  return `${WEEKDAYS[(date.getDay() + 6) % 7]} ${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function formatLongDate(date) {
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' })
  return `${weekday}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

export function formatDateTime(date) {
  return `${formatDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatWeekRange(date) {
  const start = startOfWeek(date)
  const end = addDays(start, 6)
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`
  }
  return `${start.getDate()} ${MONTHS[start.getMonth()]} – ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`
}

/* --------------------------------------------------------------- conflicts */

export function conflictFor({ diary, id, practitioner, date, minutes, duration = 30 }) {
  const key = keyOf(date)
  return diary.find(
    (a) =>
      a.id !== id &&
      a.practitioner === practitioner &&
      a.dateKey === key &&
      a.status !== 'Cancelled' &&
      overlaps(minutes, minutes + duration, startMinutes(a), endMinutes(a))
  )
}

export function nextFreeSlots({
  diary,
  practitioner,
  date,
  duration = 30,
  after = DAY_START,
  count = 3,
}) {
  const key = keyOf(date)
  const busy = diary.filter(
    (a) => a.practitioner === practitioner && a.dateKey === key && a.status !== 'Cancelled'
  )
  const first = Math.max(DAY_START, Math.ceil(after / SLOT_MINUTES) * SLOT_MINUTES)
  const free = []

  for (let m = first; m <= DAY_END - duration; m += SLOT_MINUTES) {
    const clash = busy.some((a) => overlaps(m, m + duration, startMinutes(a), endMinutes(a)))
    if (!clash) {
      free.push(timeFromMinutes(m))
      if (free.length === count) break
    }
  }
  return free
}

/* ----------------------------------------------------- reminders, messages */

export function whatsappState(appt) {
  if (appt.status === 'Cancelled') {
    return {
      confirmation: { state: appt.confirmed === false ? 'Not sent' : 'Sent', tone: appt.confirmed === false ? 'amber' : 'green' },
      reminder: { state: 'Cancelled', tone: 'red' },
    }
  }

  const reminderSent =
    appt.date <= NOW || ['Completed', 'No-show', 'Checked in'].includes(appt.status)

  return {
    confirmation: { state: appt.confirmed === false ? 'Not sent' : 'Sent', tone: appt.confirmed === false ? 'amber' : 'green' },
    reminder: reminderSent
      ? { state: 'Sent', tone: 'green' }
      : { state: `Scheduled for ${appt.time}`, tone: 'blue' },
  }
}

export function whatsappMessages(appt) {
  const state = whatsappState(appt)
  const when = formatDateTime(appt.date)

  return [
    {
      id: 'confirmation',
      title: 'Confirmation',
      state: state.confirmation.state,
      tone: state.confirmation.tone,
      body:
        state.confirmation.state === 'Sent'
          ? `Your appointment is confirmed for ${when}. — Kinesis Physiocare`
          : `No confirmation is on file for ${when}. Send one from the patient profile.`,
    },
    {
      id: 'reminder',
      title: 'Reminder',
      state: state.reminder.state,
      tone: state.reminder.tone,
      body:
        state.reminder.state === 'Cancelled'
          ? 'Reminder cancelled. No WhatsApp message will be sent for this appointment.'
          : state.reminder.state === 'Sent'
            ? `Reminder sent for ${when}. — Kinesis Physiocare`
            : `Reminder scheduled for ${when}. — Kinesis Physiocare`,
    },
  ]
}
