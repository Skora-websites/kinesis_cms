import { useMemo, useState } from 'react'
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  UserRound,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { usePatientUI } from '../lib/patientUI'
import { NOW } from '../lib/engine'
import { Button, Card, Pill, Select, Tabs } from '../components/ui'
import { AppointmentList, DayBoard, InsightStrip, WeekBoard } from '../components/appointments'
import { AppointmentDrawer, BookingModal } from '../components/appointmentPanels'
import {
  DAY_END,
  ROLE_SCOPE,
  addDays,
  clinicName,
  combineDateTime,
  conflictFor,
  dateKeyOf,
  durationFor,
  effectiveClinic,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatWeekRange,
  isSameDay,
  practitionerMeta,
  practitionersFor,
  startOfWeek,
  timeFromMinutes,
  weekDays,
} from '../lib/appointments'

const VIEWS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'list', label: 'List' },
]

const sortByDate = (rows) => rows.slice().sort((a, b) => a.date - b.date)

export default function Appointments() {
  const {
    role,
    roleKey,
    clinics,
    clinicId,
    setClinicId,
    diary,
    bookAppointment,
    rescheduleAppointment,
    setAppointmentStatus,
  } = useApp()
  const { openPatient, notify } = usePatientUI()

  const [view, setView] = useState('day')
  const [anchorDate, setAnchorDate] = useState(
    () => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate())
  )
  const [practitioner, setPractitioner] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [bookingOpen, setBookingOpen] = useState(false)

  const scope = ROLE_SCOPE[roleKey] ?? {}
  const lockedClinic = Boolean(scope.clinicId)
  const lockedPractitioner = Boolean(scope.practitioner)
  const effective = effectiveClinic(roleKey, clinicId)

  const practitionerOptions = useMemo(() => practitionersFor(effective), [effective])
  const practitionerValue = lockedPractitioner
    ? scope.practitioner
    : practitioner
        ? practitionerOptions.some((p) => p.name === practitioner)
          ? practitioner
          : 'all'
        : 'all'

  const scopedRows = useMemo(
    () =>
      diary.filter((a) => {
        if (effective !== 'all' && a.clinicId !== effective) return false
        if (practitionerValue !== 'all' && a.practitioner !== practitionerValue) return false
        return true
      }),
    [diary, effective, practitionerValue]
  )

  const anchorKey = dateKeyOf(anchorDate)
  const weekStart = startOfWeek(anchorDate)

  const weekRows = useMemo(() => {
    const keys = new Set(weekDays(anchorDate).map(dateKeyOf))
    return sortByDate(scopedRows.filter((a) => keys.has(a.dateKey)))
  }, [scopedRows, anchorDate])

  const dayRows = useMemo(
    () => sortByDate(scopedRows.filter((a) => a.dateKey === anchorKey)),
    [scopedRows, anchorKey]
  )

  const viewRows = view === 'day' ? dayRows : weekRows

  const visiblePractitioners = useMemo(() => {
    if (lockedPractitioner) return [scope.practitioner]
    if (practitionerValue !== 'all') return [practitionerValue]
    return practitionersFor(effective).map((p) => p.name)
  }, [lockedPractitioner, scope.practitioner, practitionerValue, effective])

  const todayRows = useMemo(() => {
    const key = dateKeyOf(NOW)
    return scopedRows.filter((a) => a.dateKey === key)
  }, [scopedRows])

  const todayActive = todayRows.filter((a) => a.status !== 'Cancelled')
  const todayCompleted = todayRows.filter((a) => a.status === 'Completed').length
  const todayRemaining = todayRows.filter((a) =>
    ['Booked', 'Checked in', 'Waiting'].includes(a.status)
  ).length

  const currentWeekRows = useMemo(() => {
    const keys = new Set(weekDays(NOW).map(dateKeyOf))
    return scopedRows.filter((a) => keys.has(a.dateKey))
  }, [scopedRows])

  const weekActive = currentWeekRows.filter((a) => a.status !== 'Cancelled')
  const noShowCount = currentWeekRows.filter((a) => a.status === 'No-show').length
  const noShowRate = weekActive.length ? Math.round((noShowCount / weekActive.length) * 100) : 0

  const selected = useMemo(
    () => diary.find((a) => a.id === selectedId) ?? null,
    [diary, selectedId]
  )

  const navLabel = view === 'day' ? formatDate(anchorDate) : formatWeekRange(anchorDate)

  const move = (direction) => {
    setAnchorDate((prev) => addDays(prev, view === 'day' ? direction : direction * 7))
  }

  const goToday = () => {
    setAnchorDate(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()))
  }

  const openAppointment = (appt) => setSelectedId(appt.id)

  const handleDrop = ({ appointmentId, practitioner: targetName, minutes }) => {
    const appt = diary.find((a) => a.id === appointmentId)
    if (!appt) return

    const target = practitionerMeta(targetName)
    if (target.clinicId !== appt.clinicId) {
      notify('Move the appointment within its own clinic')
      return
    }

    const duration = durationFor(appt.type)
    if (minutes + duration > DAY_END) {
      notify('Not enough room before the clinic closes')
      return
    }

    const time = timeFromMinutes(minutes)
    if (
      appt.dateKey === anchorKey &&
      appt.practitioner === targetName &&
      appt.time === time
    ) {
      return
    }

    const conflict = conflictFor({
      diary,
      id: appt.id,
      practitioner: targetName,
      date: anchorDate,
      minutes,
      duration,
    })

    if (conflict) {
      notify(`That slot is taken · ${conflict.patientName} at ${conflict.time}`)
      return
    }

    const at = combineDateTime(anchorDate, minutes)
    rescheduleAppointment(appt.id, {
      date: at,
      dateKey: anchorKey,
      time,
      hour: at.getHours(),
      weekday: at.getDay(),
      month: at.getMonth(),
      practitioner: targetName,
    })
    notify(`Reminder moved to ${formatDateTime(at)}`)
  }

  const handleDrawerReschedule = (appt, patch) => {
    rescheduleAppointment(appt.id, patch)
    notify(`Reminder moved to ${formatDateTime(patch.date)}`)
  }

  const handleCancel = (appt) => {
    setAppointmentStatus(appt.id, 'Cancelled')
    notify('Reminder cancelled')
  }

  const handleCheckIn = (appt) => {
    setAppointmentStatus(appt.id, 'Checked in')
    notify(`${appt.patientName} checked in`)
  }

  const handleNoShow = (appt) => {
    setAppointmentStatus(appt.id, 'No-show')
    notify(`No-show recorded for ${appt.patientName}`)
  }

  const handleOpenPatient = (appt) => {
    setSelectedId(null)
    openPatient(appt.patientId)
  }

  const handleBooked = (row) => {
    bookAppointment(row)
    setBookingOpen(false)
    setAnchorDate(new Date(row.date.getFullYear(), row.date.getMonth(), row.date.getDate()))
    notify(`Appointment booked · confirmation sent to ${row.patientName}`)
  }

  const todayNote = todayActive.length
    ? `${todayCompleted} completed · ${todayRemaining} still to come`
    : 'No appointments in this filter today'

  const noShowNote = weekActive.length
    ? `${noShowRate}% of ${weekActive.length} appointments this week`
    : 'No appointments in this filter this week'

  return (
    <div className="space-y-5">
      {/* Page title + the one primary action */}
      <Card className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[21px] font-semibold tracking-[-0.02em]">Appointments</h2>
            {lockedPractitioner ? <Pill tone="green" dot>My diary</Pill> : null}
            {lockedClinic && !lockedPractitioner ? <Pill tone="grey">One clinic</Pill> : null}
          </div>
          <p className="mt-1 text-[13px] text-muted">
            {view === 'day' ? formatLongDate(anchorDate) : formatWeekRange(anchorDate)}
            <span className="px-1.5 text-[#C4C4CA]">·</span>
            {clinicName(effective)}
            <span className="px-1.5 text-[#C4C4CA]">·</span>
            {viewRows.length} {viewRows.length === 1 ? 'appointment' : 'appointments'}
          </p>
        </div>
        <Button variant="primary" leftIcon={Plus} onClick={() => setBookingOpen(true)}>
          New appointment
        </Button>
      </Card>

      <InsightStrip
        todayCount={todayActive.length}
        todayNote={todayNote}
        noShowCount={noShowCount}
        noShowNote={noShowNote}
        rows={weekRows}
        weekDate={weekStart}
      />

      {/* Filters + view controls */}
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#F1F1F4] text-[#5C5C64]">
                <Building2 size={17} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <label htmlFor="appointments-clinic" className="sr-only">
                Clinic
              </label>
              {lockedClinic ? (
                <span className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-[13px] font-medium">
                  <Lock size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#8A8A90]" />
                  {clinicName(effective)}
                </span>
              ) : (
                <Select
                  id="appointments-clinic"
                  value={effective}
                  onChange={(e) => setClinicId(e.target.value)}
                  className="min-w-[190px] rounded-full bg-white"
                >
                  <option value="all">All clinics</option>
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#F1F1F4] text-[#5C5C64]">
                <UserRound size={17} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <label htmlFor="appointments-practitioner" className="sr-only">
                Practitioner
              </label>
              {lockedPractitioner ? (
                <span className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-[13px] font-medium">
                  <Lock size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#8A8A90]" />
                  {scope.practitioner}
                </span>
              ) : (
                <Select
                  id="appointments-practitioner"
                  value={practitionerValue}
                  onChange={(e) => setPractitioner(e.target.value)}
                  className="min-w-[190px] rounded-full bg-white"
                >
                  <option value="all">All practitioners</option>
                  {practitionerOptions.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} · {p.role}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs label="Calendar view" value={view} onChange={setView} tabs={VIEWS} />

            <div className="flex items-center gap-0.5">
              <Button
                size="sm"
                className="w-9 px-0"
                aria-label={view === 'day' ? 'Previous day' : 'Previous week'}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <span className="min-w-[108px] px-1 text-center text-[12.5px] font-medium tabular-nums">
                {navLabel}
              </span>
              <Button
                size="sm"
                className="w-9 px-0"
                aria-label={view === 'day' ? 'Next day' : 'Next week'}
                onClick={() => move(1)}
              >
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>

            <Button size="sm" onClick={goToday} disabled={isSameDay(anchorDate, NOW)}>
              Today
            </Button>
          </div>
        </div>

        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[11.5px] text-muted">
          <span>
            Showing <span className="text-ink">{navLabel}</span>
          </span>
          <span className="text-[#C4C4CA]">·</span>
          <span>
            {visiblePractitioners.length}{' '}
            {visiblePractitioners.length === 1 ? 'practitioner' : 'practitioners'}
          </span>
          <span className="text-[#C4C4CA]">·</span>
          <span>{clinicName(effective)}</span>
          {lockedPractitioner ? (
            <>
              <span className="text-[#C4C4CA]">·</span>
              <span>You only see appointments assigned to you</span>
            </>
          ) : null}
        </p>
      </Card>

      {view === 'day' ? (
        <DayBoard
          date={anchorDate}
          rows={dayRows}
          practitioners={visiblePractitioners}
          onOpen={openAppointment}
          onDrop={handleDrop}
        />
      ) : null}

      {view === 'week' ? (
        <WeekBoard
          date={anchorDate}
          rows={weekRows}
          onOpen={openAppointment}
          showClinic={effective === 'all'}
        />
      ) : null}

      {view === 'list' ? <AppointmentList rows={weekRows} onOpen={openAppointment} /> : null}

      <div className="flex flex-wrap items-center gap-2 px-1 text-[11.5px] text-muted">
        <CalendarDays size={13} strokeWidth={1.5} aria-hidden="true" />
        <span>
          {role.label} view · {clinicName(effective)} · reminders send on WhatsApp
        </span>
      </div>

      <BookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        diary={diary}
        roleKey={roleKey}
        clinicId={clinicId}
        practitionerFilter={practitionerValue}
        anchorDate={anchorDate}
        onSave={handleBooked}
      />

      <AppointmentDrawer
        appointment={selected}
        diary={diary}
        onClose={() => setSelectedId(null)}
        onCheckIn={handleCheckIn}
        onCancel={handleCancel}
        onNoShow={handleNoShow}
        onReschedule={handleDrawerReschedule}
        onOpenPatient={handleOpenPatient}
      />
    </div>
  )
}
