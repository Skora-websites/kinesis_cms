import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ExternalLink,
  MessageCircle,
  Search,
  UserCheck,
  UserRound,
  UserX,
  X,
} from 'lucide-react'
import { Button, Drawer, Field, Input, Modal, Pill, Select, StatusPill } from './ui'
import { initialsOf } from './appointments'
import { usePatientUI } from '../lib/patientUI'
import { NOW, formatInr } from '../lib/engine'
import { clinics } from '../lib/data'
import {
  DAY_START,
  ROLE_SCOPE,
  STATUS_STYLE,
  clinicName,
  combineDateTime,
  conflictFor,
  dateFromKey,
  dateKeyOf,
  durationFor,
  effectiveClinic,
  formatDate,
  isSameDay,
  minutesFromTime,
  nextFreeSlots,
  practitionersFor,
  slotOptions,
  typeForVisit,
  visitLabel,
  whatsappMessages,
  whatsappState,
} from '../lib/appointments'

const TODAY_KEY = dateKeyOf(NOW)
const NOW_MINUTES = NOW.getHours() * 60 + NOW.getMinutes()

/* ----------------------------------------------------------------- booking */

export function BookingModal({
  open,
  onClose,
  diary,
  roleKey,
  clinicId,
  practitionerFilter = 'all',
  anchorDate,
  onSave,
}) {
  const { patients, openRegister } = usePatientUI()
  const scope = ROLE_SCOPE[roleKey] ?? {}
  const fallbackClinic = effectiveClinic(roleKey, clinicId)
  const firstClinic = fallbackClinic === 'all' ? 'noida' : fallbackClinic

  const [query, setQuery] = useState('')
  const [patientId, setPatientId] = useState(null)
  const [clinic, setClinic] = useState(firstClinic)
  const [practitioner, setPractitioner] = useState('')
  const [visit, setVisit] = useState('Consultation')
  const [date, setDate] = useState(TODAY_KEY)
  const [time, setTime] = useState('17:00')

  const options = useMemo(() => practitionersFor(clinic), [clinic])

  useEffect(() => {
    if (!open) return
    const startClinic = fallbackClinic === 'all' ? 'noida' : fallbackClinic
    const startDate =
      anchorDate && dateKeyOf(anchorDate) >= TODAY_KEY ? dateKeyOf(anchorDate) : TODAY_KEY
    const startOptions = practitionersFor(startClinic)
    const preferred =
      scope.practitioner ??
      (practitionerFilter !== 'all'
        ? startOptions.find((p) => p.name === practitionerFilter)?.name
        : null)

    setQuery('')
    setPatientId(null)
    setClinic(startClinic)
    setPractitioner(preferred ?? startOptions[0]?.name ?? '')
    setVisit('Consultation')
    setDate(startDate)
    setTime('17:00')
  }, [open, fallbackClinic, anchorDate, practitionerFilter, scope.practitioner])

  useEffect(() => {
    if (!options.some((p) => p.name === practitioner)) {
      setPractitioner(options[0]?.name ?? '')
    }
  }, [options, practitioner])

  const patient = patients.find((p) => p.id === patientId) ?? null
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return patients.slice(0, 5)
    const digits = q.replace(/\D/g, '')
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (digits.length >= 3 && p.mobile.replace(/\D/g, '').includes(digits))
      )
      .slice(0, 6)
  }, [patients, query])

  const type = typeForVisit(visit)
  const duration = durationFor(type)
  const dateObj = date ? dateFromKey(date) : null
  const minutes = minutesFromTime(time)
  const past = Boolean(dateObj && isSameDay(dateObj, NOW) && minutes < NOW_MINUTES)
  const conflict = useMemo(() => {
    if (!dateObj || !practitioner) return null
    return conflictFor({ diary, practitioner, date: dateObj, minutes, duration }) ?? null
  }, [diary, practitioner, dateObj, minutes, duration])

  const suggestions = useMemo(() => {
    if (!conflict || !dateObj || !practitioner) return []
    const floor = isSameDay(dateObj, NOW) ? Math.max(minutes, NOW_MINUTES) : minutes
    const after = nextFreeSlots({
      diary,
      practitioner,
      date: dateObj,
      duration,
      after: floor,
      count: 3,
    })
    if (after.length >= 3) return after
    const startFloor = isSameDay(dateObj, NOW) ? NOW_MINUTES : DAY_START
    const fromStart = nextFreeSlots({
      diary,
      practitioner,
      date: dateObj,
      duration,
      after: startFloor,
      count: 3,
    })
    return [...new Set([...after, ...fromStart])].slice(0, 3)
  }, [conflict, diary, practitioner, dateObj, minutes, duration])

  const valid = Boolean(patient && practitioner && dateObj && !conflict && !past)

  const save = () => {
    if (!valid) return
    const at = combineDateTime(dateObj, minutes)
    onSave({
      id: `AP-BK-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.name,
      mobile: patient.mobile,
      clinicId: clinic,
      clinicName: clinicName(clinic),
      type,
      practitioner,
      time,
      hour: Math.floor(minutes / 60),
      date: at,
      dateKey: dateKeyOf(dateObj),
      weekday: at.getDay(),
      month: at.getMonth(),
      status: 'Booked',
      confirmed: true,
      amount: type === 'Physiotherapy' ? 750 : type === 'Follow-up' ? 800 : 1000,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New appointment"
      description="One diary for every clinic. Confirmation and reminder go out on WhatsApp."
      width="max-w-[600px]"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!valid}>
            Save appointment
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Patient" htmlFor="appt-search" hint="Search by name, mobile number or patient ID.">
          <div className="relative">
            <Search
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8A90]"
            />
            <Input
              id="appt-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPatientId(null)
              }}
              placeholder={patient ? `${patient.name} selected` : 'e.g. Meera, 9891…, KP-1004'}
              className="pl-10"
              autoComplete="off"
            />
          </div>
        </Field>

        {patient ? (
          <div className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDEDF0] text-[11px] font-semibold text-[#414148]">
                {initialsOf(patient.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-medium">{patient.name}</span>
                <span className="block truncate text-[11.5px] text-muted">
                  {patient.id} · {patient.mobile}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPatientId(null)
                setQuery('')
              }}
              className="shrink-0 rounded-full px-2 py-1 text-[11.5px] font-medium text-muted hover:text-ink"
            >
              Change
            </button>
          </div>
        ) : (
          <div className="max-h-[180px] overflow-y-auto scroll-thin rounded-[16px] border border-line bg-white">
            {results.length ? (
              <ul className="divide-y divide-line/70">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientId(p.id)
                        setQuery('')
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F5F7]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">{p.name}</span>
                        <span className="block truncate text-[11.5px] text-muted">
                          {p.id} · {p.mobile}
                        </span>
                      </span>
                      <UserRound size={15} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-[#A0A0A6]" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-4 py-5 text-center">
                <p className="text-[13px] font-medium">No patient matches “{query}”</p>
                <p className="mt-1 text-[11.5px] text-muted">Register the patient first, then book.</p>
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    onClose()
                    openRegister()
                  }}
                >
                  Register patient
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Clinic" htmlFor="appt-clinic">
            <Select
              id="appt-clinic"
              value={clinic}
              disabled={Boolean(scope.clinicId)}
              onChange={(e) => setClinic(e.target.value)}
            >
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Practitioner" htmlFor="appt-practitioner">
            <Select
              id="appt-practitioner"
              value={practitioner}
              disabled={Boolean(scope.practitioner)}
              onChange={(e) => setPractitioner(e.target.value)}
            >
              {options.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} · {p.role}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Visit type" htmlFor="appt-visit">
            <Select id="appt-visit" value={visit} onChange={(e) => setVisit(e.target.value)}>
              <option>Consultation</option>
              <option>Physio session</option>
              <option>Follow-up</option>
            </Select>
          </Field>

          <Field label="Date" htmlFor="appt-date">
            <Input
              id="appt-date"
              type="date"
              value={date}
              min={TODAY_KEY}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Time"
          htmlFor="appt-time"
          hint={`${duration} minutes · clinic hours 8 AM to 8 PM`}
        >
          <Select id="appt-time" value={time} onChange={(e) => setTime(e.target.value)}>
            {slotOptions().map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </Select>
        </Field>

        {conflict ? (
          <div className="rounded-[16px] border border-[#E9CFA0] bg-[#FDF5E6] p-4" aria-live="polite">
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-[#7A4E0B]">
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                <span className="font-semibold">{practitioner}</span> is already with{' '}
                <span className="font-semibold">{conflict.patientName}</span> at {conflict.time}. Pick
                another time for this slot.
              </span>
            </p>
            {suggestions.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 pl-6">
                <span className="text-[11.5px] text-[#7A4E0B]">Next free:</span>
                {suggestions.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTime(slot)}
                    className="rounded-full border border-[#E9CFA0] bg-white px-2.5 py-1 text-[12px] font-medium text-[#7A4E0B] transition-colors hover:bg-[#FDF5E6]"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {past ? (
          <p className="flex items-start gap-2 rounded-[14px] border border-[#E9CFA0] bg-[#FDF5E6] px-3.5 py-2.5 text-[12.5px] text-[#7A4E0B]" aria-live="polite">
            <AlertTriangle size={15} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
            That time has already passed today. Choose a later slot.
          </p>
        ) : null}

        <p className="text-[11.5px] leading-relaxed text-muted">
          {patient
            ? `Confirmation sends immediately. Reminder is scheduled for ${formatDate(dateObj ?? NOW)} at ${time}.`
            : 'Choose a patient to continue. No slot is held until you save.'}
        </p>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ drawer */

function DetailRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/70 py-2.5 last:border-0">
      <dt className="shrink-0 text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-[12.5px] font-medium">{children}</dd>
    </div>
  )
}

function MessageCard({ message }) {
  return (
    <li className="rounded-[15px] border border-line bg-white px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-medium">{message.title}</p>
        <Pill tone={message.tone} dot className="text-[10.5px]">
          {message.state}
        </Pill>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{message.body}</p>
    </li>
  )
}

export function AppointmentDrawer({
  appointment,
  diary,
  onClose,
  onCheckIn,
  onCancel,
  onNoShow,
  onReschedule,
  onOpenPatient,
}) {
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [newDate, setNewDate] = useState(TODAY_KEY)
  const [newTime, setNewTime] = useState('17:00')

  useEffect(() => {
    if (!appointment) return
    setRescheduleOpen(false)
    setNewDate(appointment.dateKey ?? dateKeyOf(appointment.date))
    setNewTime(appointment.time ?? '17:00')
  }, [appointment?.id])

  const dateObj = newDate ? dateFromKey(newDate) : null
  const minutes = minutesFromTime(newTime)
  const duration = appointment ? durationFor(appointment.type) : 30
  const past = Boolean(dateObj && isSameDay(dateObj, NOW) && minutes < NOW_MINUTES)
  const conflict = useMemo(() => {
    if (!rescheduleOpen || !dateObj || !appointment) return null
    return (
      conflictFor({
        diary,
        id: appointment.id,
        practitioner: appointment.practitioner,
        date: dateObj,
        minutes,
        duration,
      }) ?? null
    )
  }, [rescheduleOpen, diary, appointment, dateObj, minutes, duration])

  const suggestions = useMemo(() => {
    if (!conflict || !dateObj || !appointment) return []
    return nextFreeSlots({
      diary,
      practitioner: appointment.practitioner,
      date: dateObj,
      duration,
      after: minutes,
      count: 3,
    })
  }, [conflict, diary, appointment, dateObj, minutes, duration])

  if (!appointment) return null

  const appt = appointment
  const status = appt.status
  const active = !['Cancelled', 'Completed'].includes(status)
  const canCheckIn = status === 'Booked'
  const canNoShow = active && status !== 'No-show'
  const messages = whatsappMessages(appt)
  const messageState = whatsappState(appt)

  const saveReschedule = () => {
    if (!dateObj || conflict || past) return
    const at = combineDateTime(dateObj, minutes)
    onReschedule(appt, {
      date: at,
      dateKey: dateKeyOf(dateObj),
      time: newTime,
      hour: at.getHours(),
      weekday: at.getDay(),
      month: at.getMonth(),
    })
    setRescheduleOpen(false)
  }

  return (
    <Drawer
      open={Boolean(appointment)}
      onClose={onClose}
      title={appt.patientName}
      description={`${formatDate(appt.date)} · ${appt.time} · ${visitLabel(appt.type)}`}
      footer={
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="flex-1 justify-center"
              leftIcon={ExternalLink}
              onClick={() => onOpenPatient(appt)}
            >
              Open patient
            </Button>
            {canCheckIn ? (
              <Button
                size="sm"
                className="flex-1 justify-center"
                leftIcon={UserCheck}
                onClick={() => onCheckIn(appt)}
              >
                Check in
              </Button>
            ) : null}
          </div>
          {active ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                leftIcon={CalendarClock}
                onClick={() => setRescheduleOpen((v) => !v)}
              >
                Reschedule
              </Button>
              {canNoShow ? (
                <Button size="sm" leftIcon={UserX} onClick={() => onNoShow(appt)}>
                  Mark no-show
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="quiet"
                className="text-[#9A2B2B] hover:bg-[#FBE7E7] hover:text-[#9A2B2B]"
                onClick={() => onCancel(appt)}
              >
                Cancel
              </Button>
            </div>
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDEDF0] text-[13px] font-semibold text-[#414148]">
              {initialsOf(appt.patientName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold">{appt.patientName}</p>
              <p className="truncate text-[11.5px] text-muted">
                {appt.patientId} · {appt.mobile}
              </p>
            </div>
          </div>
          <StatusPill status={status} />
        </div>

        <dl className="rounded-[16px] border border-line bg-white px-4">
          <DetailRow label="Visit">{visitLabel(appt.type)}</DetailRow>
          <DetailRow label="Clinic">{clinicName(appt.clinicId)}</DetailRow>
          <DetailRow label="Practitioner">{appt.practitioner}</DetailRow>
          <DetailRow label="Date">{formatDate(appt.date)}</DetailRow>
          <DetailRow label="Time">
            <span className="tabular-nums">{appt.time}</span>
          </DetailRow>
          <DetailRow label="Status">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: STATUS_STYLE[status]?.dot ?? '#8A8A90' }}
              />
              {status}
            </span>
          </DetailRow>
          {appt.amount ? <DetailRow label="Fee">{formatInr(appt.amount)}</DetailRow> : null}
        </dl>

        {rescheduleOpen ? (
          <div className="rounded-[16px] border border-line bg-white p-4">
            <p className="text-[13px] font-medium">Move this appointment</p>
            <p className="mt-1 text-[11.5px] text-muted">
              Reminder will be moved with it. The old slot is released immediately.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="New date" htmlFor="drawer-date">
                <Input
                  id="drawer-date"
                  type="date"
                  value={newDate}
                  min={TODAY_KEY}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </Field>
              <Field label="New time" htmlFor="drawer-time">
                <Select id="drawer-time" value={newTime} onChange={(e) => setNewTime(e.target.value)}>
                  {slotOptions().map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {conflict ? (
              <div className="mt-3 rounded-[13px] border border-[#E9CFA0] bg-[#FDF5E6] p-3" aria-live="polite">
                <p className="flex items-start gap-2 text-[12px] leading-relaxed text-[#7A4E0B]">
                  <AlertTriangle size={14} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>
                    {appt.practitioner} already has {conflict.patientName} at {conflict.time}.
                  </span>
                </p>
                {suggestions.length ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {suggestions.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setNewTime(slot)}
                        className="rounded-full border border-[#E9CFA0] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#7A4E0B] hover:bg-[#FDF5E6]"
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {past ? (
              <p className="mt-3 text-[12px] text-[#9A2B2B]">That time has already passed today.</p>
            ) : null}

            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" onClick={() => setRescheduleOpen(false)}>
                Keep current
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={saveReschedule}
                disabled={Boolean(conflict) || past}
              >
                Save new time
              </Button>
            </div>
          </div>
        ) : null}

        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold">
              <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" className="text-[#186B45]" />
              WhatsApp
            </h3>
            <span className="text-[11.5px] text-muted">
              {messageState.reminder.state === 'Cancelled'
                ? 'Reminder cancelled'
                : messageState.reminder.state === 'Sent'
                  ? 'Reminder sent'
                  : 'Reminder scheduled'}
            </span>
          </div>
          <ul className="mt-2 space-y-2">
            {messages.map((message) => (
              <MessageCard key={message.id} message={message} />
            ))}
          </ul>
        </div>

        <div className="rounded-[16px] border border-line bg-[#F5F5F7] px-4 py-3">
          <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
            {status === 'Cancelled' ? (
              <X size={14} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-[#9A2B2B]" />
            ) : (
              <Check size={14} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-[#186B45]" />
            )}
            {status === 'Cancelled'
              ? 'This appointment is cancelled. The reminder will not be sent.'
              : 'Every change here updates the WhatsApp reminder automatically.'}
          </p>
        </div>
      </div>
    </Drawer>
  )
}
