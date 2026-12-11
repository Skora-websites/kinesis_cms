import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Lock,
  MessageCircle,
  User,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical, THERAPIES } from '../lib/clinical'
import { usePatientUI } from '../lib/patientUI'
import {
  NOW,
  dayKey,
  patients,
  sessions as engineSessions,
} from '../lib/engine'
import {
  PHYSIO,
  planFor,
  prescriptionFor,
  suggestNextSlot,
  timeOptions,
} from '../lib/physioData'
import { Button, Card, EmptyState, Field, Input, Pill, Select, StatusPill } from '../components/ui'
import { ProgressRing, TrendChart } from '../components/charts'

const PROGRESS = [
  { label: 'Worse', value: 1 },
  { label: 'Slightly worse', value: 2 },
  { label: 'Same', value: 3 },
  { label: 'Better', value: 4 },
  { label: 'Much better', value: 5 },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const shortDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`
const longDate = (d) =>
  d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

const chipClass = (active) =>
  `inline-flex min-h-[48px] items-center justify-center rounded-full px-4 text-[13px] font-medium transition-colors ${
    active
      ? 'border border-ink bg-ink text-white'
      : 'border border-[rgba(15,15,20,0.10)] bg-white text-[#3A3A42] hover:border-[rgba(15,15,20,0.24)]'
  }`

const textareaClass =
  'min-h-[104px] w-full rounded-[14px] border border-[rgba(15,15,20,0.10)] bg-white px-3.5 py-3 text-[14px] leading-relaxed text-ink placeholder:text-[#9A9AA0] focus:border-[rgba(15,15,20,0.24)]'

export default function Session() {
  const { appointmentId } = useParams()
  const navigate = useNavigate()
  const { allAppointments, setAppointmentStatus, bookAppointment } = useApp()
  const { sessions: logged, saveSession, signed } = useClinical()
  const { notify, openPatient } = usePatientUI()

  const appt = allAppointments.find((a) => a.id === appointmentId)
  const patientId = appt?.patientId
  const patient = patientId ? patients.find((p) => p.id === patientId) : null

  const plan = patientId ? planFor(patientId) : null
  const localSessions = logged.filter((s) => s.patientId === patientId)
  const previous = useMemo(
    () =>
      [
        ...engineSessions.filter((s) => s.patientId === patientId),
        ...localSessions,
      ].sort((a, b) => a.date - b.date),
    [patientId, localSessions]
  )

  const rx =
    signed
      .filter((row) => row.patientId === patientId)
      .sort((a, b) => b.version - a.version)[0] ?? prescriptionFor(patientId)

  const total = rx?.sessions ?? plan?.prescribed ?? 10
  const done = Math.min(total, (plan?.completed ?? 0) + localSessions.length)
  const sessionNo = Math.min(total, done + 1)

  const next = useMemo(
    () => suggestNextSlot(rx?.frequency ?? plan?.frequency ?? '2× week'),
    [rx, plan]
  )

  const [treatment, setTreatment] = useState([])
  const [otherTreatment, setOtherTreatment] = useState('')
  const [observations, setObservations] = useState('')
  const [progress, setProgress] = useState('Better')
  const [pain, setPain] = useState(previous.length ? previous[previous.length - 1].painAfter ?? 6 : 6)
  const [notes, setNotes] = useState('')
  const timeChoices = useMemo(
    () => [...new Set([...timeOptions(), appt?.time].filter(Boolean))].sort(),
    [appt?.time]
  )

  const [nextDate, setNextDate] = useState(next.date)
  const [nextTime, setNextTime] = useState(
    appt?.time && timeChoices.includes(appt.time) ? appt.time : timeChoices[0]
  )
  const [saved, setSaved] = useState(false)

  // Open the record at the top, not where the list was left.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [appointmentId])

  if (!appt) {
    return (
      <Card className="overflow-hidden">
        <EmptyState
          icon={CalendarClock}
          title="Session not found"
          description="This session is not on today's list. Open it again from My patients today."
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              Back to my day
            </Button>
          }
        />
      </Card>
    )
  }

  const painBefore = previous.length
    ? previous[previous.length - 1].painAfter ?? 6
    : plan?.painAtStart ?? 6

  const painTrend = previous.slice(-8).map((s) => ({
    label: shortDate(s.date),
    value: s.painBefore,
  }))

  const toggleTreatment = (name) => {
    setTreatment((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]
    )
  }

  const bookedNext =
    nextDate && nextTime
      ? new Date(`${nextDate}T${nextTime}:00`)
      : null

  const handleSave = () => {
    const performed = [...treatment, otherTreatment.trim()].filter(Boolean)
    if (!performed.length) {
      notify('Choose at least one treatment before you save.')
      return
    }

    saveSession({
      id: `PSL-${appt.id}`,
      appointmentId: appt.id,
      patientId,
      patientName: appt.patientName,
      clinicId: appt.clinicId,
      therapist: PHYSIO.name,
      date: NOW,
      dateKey: dayKey(NOW),
      time: appt.time,
      planId: plan?.id,
      sessionNumber: sessionNo,
      treatment: performed,
      observations: observations.trim(),
      progress: PROGRESS.find((p) => p.label === progress)?.value ?? 4,
      painBefore,
      painAfter: Number(pain),
      notes: notes.trim(),
      status: 'Completed',
    })

    setAppointmentStatus(appt.id, 'Completed')

    if (bookedNext) {
      bookAppointment({
        id: `AP-BK-${Date.now()}`,
        patientId,
        patientName: appt.patientName,
        mobile: patient?.mobile,
        clinicId: appt.clinicId,
        clinicName: appt.clinicName,
        type: 'Physiotherapy',
        practitioner: PHYSIO.name,
        date: bookedNext,
        dateKey: dayKey(bookedNext),
        time: nextTime,
        hour: Number(nextTime.slice(0, 2)),
        status: 'Booked',
        confirmed: false,
        amount: appt.amount ?? 750,
        sessionNumber: sessionNo + 1,
      })
    }

    setSaved(true)
    notify('WhatsApp confirmation will be sent')
    window.setTimeout(() => navigate('/'), 900)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full px-3 text-[13.5px] font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink"
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          My sessions
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="grey">{PHYSIO.name}</Pill>
          <StatusPill status={saved ? 'Completed' : appt.status} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Patient, plan and what the doctor prescribed */}
        <div className="space-y-5 lg:col-span-5">
          <Card as="section" className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                  Patient
                </p>
                <button
                  type="button"
                  onClick={() => openPatient(patientId)}
                  className="mt-1 block truncate text-left text-[22px] font-semibold tracking-[-0.02em] hover:underline"
                >
                  {appt.patientName}
                </button>
                <p className="mt-1 text-[12.5px] text-muted">
                  {patientId} · {appt.time} · {appt.type}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-5">
              <ProgressRing
                value={(sessionNo / Math.max(1, total)) * 100}
                size={118}
                stroke={10}
                center={`${sessionNo} of ${total}`}
                label="session"
              />
              <div className="min-w-0">
                <p className="text-[13px] font-medium">{plan ? plan.diagnosis : 'No active plan'}</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  {plan
                    ? `${plan.prescribed} sessions · ${
                        typeof plan.frequency === 'number'
                          ? `${plan.frequency}× week`
                          : plan.frequency
                      }`
                    : 'Plan starts after the first session'}
                </p>
                <p className="mt-2 text-[12.5px] text-muted">
                  {done} done · {Math.max(0, total - done)} left
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-[16px] bg-[#F7F7F9] p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                Pain score, earlier sessions
              </p>
              {painTrend.length ? (
                <div className="mt-2">
                  <TrendChart
                    data={painTrend}
                    height={104}
                    valueFormat={(v) => `${v} / 10`}
                    tickFormat={(v) => `${v}`}
                    valueLabel="Pain"
                  />
                </div>
              ) : (
                <p className="mt-2 text-[12.5px] text-muted">
                  No earlier sessions. This is the first one.
                </p>
              )}
            </div>
          </Card>

          <Card as="section" className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
                <ClipboardList size={16} strokeWidth={1.5} aria-hidden="true" />
                Prescription
              </h2>
              <Pill tone="grey">
                <Lock size={11} strokeWidth={1.5} aria-hidden="true" className="mr-0.5" />
                Read only
              </Pill>
            </div>

            {rx ? (
              <div className="mt-3 space-y-3 text-[13px]">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[15px] font-medium">{rx.sessions} sessions</span>
                  <span className="text-muted">
                    ·{' '}
                    {typeof rx.frequency === 'number' ? `${rx.frequency}× week` : rx.frequency}
                  </span>
                </div>
                <p className="text-muted">
                  {rx.doctor || 'Doctor'} · v{rx.version ?? 1} · {shortDate(rx.date)}
                </p>
                {rx.therapies?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {rx.therapies.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-[#E4F3EA] px-2.5 py-1 text-[11.5px] font-medium text-[#186B45]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
                {rx.precautions ? (
                  <p className="rounded-[12px] bg-[#FBE7E7] px-3 py-2 text-[12.5px] text-[#9A2B2B]">
                    Precaution: {rx.precautions}
                  </p>
                ) : null}
                {rx.recommendations ? (
                  <p className="text-[12.5px] leading-relaxed text-muted">{rx.recommendations}</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-muted">
                The doctor has not signed a prescription for this patient yet.
              </p>
            )}
          </Card>
        </div>

        {/* Session form */}
        <Card as="section" className="p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Session record</h1>
              <p className="mt-1 text-[12.5px] text-muted">
                Date, time and therapist fill in automatically.
              </p>
            </div>
            <Pill tone="green" dot>
              Live
            </Pill>
          </div>

          <div className="mt-4 grid gap-3 rounded-[16px] bg-[#F7F7F9] p-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-muted">Date</p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium">
                <CalendarClock size={14} strokeWidth={1.5} aria-hidden="true" />
                {longDate(NOW)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-muted">Time</p>
              <p className="mt-1 text-[13px] font-medium tabular-nums">{appt.time}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-muted">
                Therapist
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium">
                <User size={14} strokeWidth={1.5} aria-hidden="true" />
                {PHYSIO.name}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <Field label="Treatment performed">
              <div className="flex flex-wrap gap-2">
                {THERAPIES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={treatment.includes(name)}
                    onClick={() => toggleTreatment(name)}
                    className={chipClass(treatment.includes(name))}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <Input
                className="mt-2 min-h-[48px]"
                placeholder="Other treatment, if any"
                value={otherTreatment}
                onChange={(e) => setOtherTreatment(e.target.value)}
                aria-label="Other treatment"
              />
            </Field>

            <Field label="Observations" htmlFor="session-observations">
              <textarea
                id="session-observations"
                className={textareaClass}
                placeholder="What you saw and felt during the session"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
              />
            </Field>

            <Field label="Progress today">
              <div className="flex flex-wrap gap-2">
                {PROGRESS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={progress === p.label}
                    onClick={() => setProgress(p.label)}
                    className={chipClass(progress === p.label)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p className="text-[12px] text-muted">
                {progress === 'Worse' || progress === 'Slightly worse'
                  ? 'Add a note for the doctor about this change.'
                  : 'This value goes into the patient chart.'}
              </p>
            </Field>

            <Field label="Pain score now" htmlFor="session-pain">
              <div className="flex items-center gap-4">
                <input
                  id="session-pain"
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={pain}
                  onChange={(e) => setPain(Number(e.target.value))}
                  className="h-12 w-full flex-1 accent-[#0B7A55]"
                  aria-valuetext={`${pain} out of 10`}
                />
                <span className="w-[74px] shrink-0 rounded-[14px] bg-[#F1F1F4] py-2 text-center text-[20px] font-semibold tabular-nums">
                  {pain}
                  <span className="text-[12px] font-normal text-muted"> /10</span>
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-muted">
                <span>0 · no pain</span>
                <span>10 · worst</span>
              </div>
              <p className="text-[12px] text-muted">
                Last session ended at {painBefore} · {pain} now
              </p>
            </Field>

            <Field label="Session notes" htmlFor="session-notes">
              <textarea
                id="session-notes"
                className={textareaClass}
                placeholder="Home exercises, next steps, anything the patient should know"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>

            <div className="rounded-[18px] border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[13.5px] font-medium">Book next session</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    Suggested from the plan: {next.label}, {nextTime}
                  </p>
                </div>
                <Pill tone="grey">Session {sessionNo + 1} of {total}</Pill>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Date" htmlFor="next-date">
                  <Input
                    id="next-date"
                    type="date"
                    className="min-h-[48px]"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                  />
                </Field>
                <Field label="Time" htmlFor="next-time">
                  <Select
                    id="next-time"
                    className="min-h-[48px]"
                    value={nextTime}
                    onChange={(e) => setNextTime(e.target.value)}
                  >
                    {timeChoices.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <p className="mt-2 flex items-start gap-1.5 text-[12px] text-muted">
                <MessageCircle size={13} strokeWidth={1.5} aria-hidden="true" className="mt-0.5" />
                A WhatsApp confirmation goes to the patient when you save.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="flex items-center gap-1.5 text-[12px] text-muted">
              <CheckCircle2 size={14} strokeWidth={1.5} aria-hidden="true" />
              One session · updates the plan and books the next visit
            </p>
            <Button
              variant="primary"
              className="min-h-[52px] px-6"
              onClick={handleSave}
              disabled={saved}
            >
              {saved ? 'Session saved' : 'Save session'}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
