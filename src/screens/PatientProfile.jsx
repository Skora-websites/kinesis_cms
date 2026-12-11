import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarPlus,
  ChevronRight,
  Download,
  FileText,
  IndianRupee,
  Printer,
  Upload,
  UserRound,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { ageFrom, usePatientUI } from '../lib/patientUI'
import { buildProfile, sessionNote, whatsappFor } from '../lib/patientProfile'
import { NOW, clinicsById, formatInr } from '../lib/engine'
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  Pill,
  StatusPill,
  Table,
  Tabs,
} from '../components/ui'
import { BarChart, ProgressBar, ProgressRing, TrendChart } from '../components/charts'
import { NewAppointmentModal, RecordPaymentModal } from '../components/patientActions'
import { UploadReportModal } from '../components/billing'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'consultations', label: 'Consultations' },
  { value: 'prescriptions', label: 'Prescriptions' },
  { value: 'sessions', label: 'Sessions' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'billing', label: 'Billing' },
  { value: 'reports', label: 'Reports' },
  { value: 'activity', label: 'Activity' },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fmtDate = (date) =>
  `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`

const fmtShort = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`

const fmtTime = (date) =>
  date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

// Seeded plans store 3, signed plans store "3× week".
const frequencyLabel = (frequency) =>
  typeof frequency === 'number' ? `${frequency} per week` : frequency || '—'

const clinicShort = (id) => ({ noida: 'Noida', ghaziabad: 'Ghaziabad', delhi: 'Delhi' }[id] ?? id)

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

export default function PatientProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { patients, aliasesFor, setConsent, notify } = usePatientUI()
  const { clinicId, bookings, extraPayments, bookAppointment, addPayment, overrides, paymentReversals } =
    useApp()
  const { signed: clinicalPrescriptions, sessions: clinicalSessions } = useClinical()

  const patient = patients.find((p) => p.id === id)
  const aliases = useMemo(() => aliasesFor(id), [aliasesFor, id])
  const data = useMemo(
    () =>
      patient
        ? buildProfile(patient, aliases, {
            bookings,
            extraPayments,
            extraPrescriptions: clinicalPrescriptions,
            extraSessions: clinicalSessions,
            overrides,
            reversals: paymentReversals,
          })
        : null,
    [patient, aliases, bookings, extraPayments, clinicalPrescriptions, clinicalSessions, overrides, paymentReversals]
  )

  const paymentOptions = useMemo(
    () =>
      patient
        ? [
            {
              id: patient.id,
              name: patient.name,
              meta: data?.due ? `${formatInr(data.due)} due` : 'no dues',
              clinicId: patient.firstVisitClinic,
            },
          ]
        : [],
    [patient, data?.due]
  )

  const [tab, setTab] = useState('overview')
  const [bookingOpen, setBookingOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [consultation, setConsultation] = useState(null)
  const [prescription, setPrescription] = useState(null)
  const [printRx, setPrintRx] = useState(null)

  if (!patient || !data) {
    return (
      <Card className="overflow-hidden">
        <EmptyState
          icon={UserRound}
          title="Patient not found"
          description="This record may have been merged into another profile."
          action={
            <Button leftIcon={ArrowLeft} onClick={() => navigate('/')}>
              Back to today
            </Button>
          }
        />
      </Card>
    )
  }

  const age = ageFrom(patient.dob)
  const clinicName = clinicsById[patient.firstVisitClinic]?.name ?? 'Kinesis'
  const plan = data.plan
  const completed = plan?.completed ?? 0
  const prescribed = plan?.prescribed ?? 0
  const planPct = prescribed ? (completed / prescribed) * 100 : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-ink text-[16px] font-semibold text-white">
              {initialsOf(patient.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-light leading-tight tracking-[-0.025em] sm:text-[28px]">
                  {patient.name}
                </h1>
                <Pill tone="grey">{patient.id}</Pill>
              </div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <span>{patient.mobile}</span>
                <span className="text-[#C4C4CA]">·</span>
                <span>{age != null ? `${age} years` : 'Age not recorded'}</span>
                <span className="text-[#C4C4CA]">·</span>
                <span>First visit {clinicName}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConsent(patient.id, !patient.consent)}
                  aria-pressed={patient.consent}
                  aria-label="Toggle WhatsApp consent"
                  className="inline-flex min-h-[32px] items-center rounded-full"
                >
                  <Pill tone={patient.consent ? 'green' : 'amber'} dot>
                    {patient.consent ? 'WhatsApp agreed' : 'WhatsApp opted out'}
                  </Pill>
                </button>
                {patient.possibleDuplicateOf ? (
                  <Pill tone="amber">Possible duplicate</Pill>
                ) : null}
                {patient.isNew ? <Pill tone="blue">New today</Pill> : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button leftIcon={IndianRupee} onClick={() => setPaymentOpen(true)}>
              Record payment
            </Button>
            <Button variant="primary" leftIcon={CalendarPlus} onClick={() => setBookingOpen(true)}>
              Book appointment
            </Button>
          </div>
        </div>
      </Card>

      {/* Key figures */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] text-muted">Treatment plan</p>
              <p className="mt-1 text-[15px] font-medium">{plan?.diagnosis ?? 'No active plan'}</p>
              <p className="mt-0.5 text-[12.5px] text-muted">
                {plan
                  ? `${plan.frequency} sessions a week · started ${fmtShort(plan.startDate)}`
                  : 'Book a consultation to start one'}
              </p>
            </div>
            {plan ? <Pill tone={plan.status === 'Active' ? 'green' : 'grey'}>{plan.status}</Pill> : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-6">
            <ProgressRing
              value={planPct}
              label="sessions"
              size={96}
              center={prescribed ? `${completed}/${prescribed}` : '—'}
            />
            <div className="min-w-0">
              <p className="text-[14px]">
                <span className="font-semibold tabular-nums">{completed}</span> of{' '}
                <span className="font-semibold tabular-nums">{prescribed || '—'}</span> sessions
              </p>
              <p className="mt-1 text-[12.5px] text-muted">
                {data.nextSession
                  ? `Next: ${fmtDate(data.nextSession.date)} at ${data.nextSession.time}`
                  : 'No next session booked'}
              </p>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5 sm:p-6">
          <div>
            <p className="text-[13px] text-muted">Amount due</p>
            {data.due > 0 ? (
              <p className="mt-2 text-[30px] font-medium leading-none tracking-[-0.02em] text-[#8A5A10] tabular-nums">
                {formatInr(data.due)}
              </p>
            ) : (
              <div className="mt-2">
                <Pill tone="green" dot>
                  No dues
                </Pill>
              </div>
            )}
            <p className="mt-2 text-[12.5px] text-muted">
              Paid {formatInr(data.paid)} · {data.payments.length} payments
              {data.payments[0] ? ` · last ${fmtShort(data.payments[0].date)}` : ''}
            </p>
          </div>
          <div className="mt-4">
            <Button size="sm" onClick={() => setPaymentOpen(true)}>
              Record a payment
            </Button>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="space-y-4">
        <Tabs label="Patient record sections" value={tab} onChange={setTab} tabs={TABS} />

        {tab === 'overview' ? <Overview patient={patient} data={data} /> : null}
        {tab === 'consultations' ? (
          <Consultations data={data} onOpen={setConsultation} />
        ) : null}
        {tab === 'prescriptions' ? (
          <Prescriptions
            data={data}
            onView={setPrescription}
            onPrint={setPrintRx}
            onDownload={(rx) => notify(`Prescription v${rx.version} downloaded`)}
          />
        ) : null}
        {tab === 'sessions' ? <Sessions data={data} /> : null}
        {tab === 'appointments' ? <Appointments data={data} /> : null}
        {tab === 'billing' ? <Billing data={data} /> : null}
        {tab === 'reports' ? <Reports patient={patient} notify={notify} /> : null}
        {tab === 'activity' ? <Activity data={data} /> : null}
      </div>

      <NewAppointmentModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        clinicId={clinicId}
        defaultPatientId={patient.id}
        onSave={(appt) => {
          bookAppointment(appt)
          notify(`Appointment booked for ${patient.name}`)
          setBookingOpen(false)
        }}
      />

      <RecordPaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        options={paymentOptions}
        defaultPatientId={patient.id}
        onSave={(payment) => {
          addPayment(payment)
          notify(`${formatInr(payment.amount)} recorded via ${payment.mode}`)
          setPaymentOpen(false)
        }}
      />

      <ConsultationDrawer consultation={consultation} onClose={() => setConsultation(null)} />

      <PrescriptionModal
        rx={prescription}
        patient={patient}
        onClose={() => setPrescription(null)}
        onPrint={() => {
          setPrintRx(prescription)
          setPrescription(null)
        }}
      />

      <PrintPreview
        rx={printRx}
        patient={patient}
        clinicName={clinicName}
        onClose={() => setPrintRx(null)}
      />
    </div>
  )
}

/* ---------------------------------------------------------------- overview */

function Overview({ patient, data }) {
  const plan = data.plan

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="space-y-6 xl:col-span-7">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Active treatment plan</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {plan ? `${plan.diagnosis} · ${plan.doctor}` : 'No plan on record'}
              </p>
            </div>
            {plan ? <Pill tone={plan.status === 'Active' ? 'green' : 'grey'}>{plan.status}</Pill> : null}
          </div>

          {plan ? (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Sessions', value: `${plan.completed} of ${plan.prescribed}` },
                  { label: 'Frequency', value: `${plan.frequency} / week` },
                  { label: 'Started', value: fmtShort(plan.startDate) },
                  {
                    label: 'Next session',
                    value: data.nextSession
                      ? `${fmtShort(data.nextSession.date)} · ${data.nextSession.time}`
                      : 'Not booked',
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-[14px] border border-line bg-white px-3.5 py-3">
                    <p className="text-[11.5px] text-muted">{item.label}</p>
                    <p className="mt-0.5 text-[13.5px] font-medium">{item.value}</p>
                  </div>
                ))}
              </div>
              <ProgressBar
                label="Plan completion"
                value={plan.completed}
                target={plan.prescribed}
                caption={`${Math.round((plan.completed / Math.max(1, plan.prescribed)) * 100)}% of the prescribed sessions are done`}
              />
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="No treatment plan yet"
              description="A doctor creates the plan after the first consultation."
            />
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Pain score across sessions</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Current plan · 0 = no pain, 10 = worst · {data.pain.length} sessions
          </p>
          <div className="mt-4">
            {data.pain.length > 1 ? (
              <TrendChart
                data={data.pain}
                height={200}
                valueFormat={(v) => v.toFixed(1)}
                tickFormat={(v) => `${v}`}
                valueLabel="Pain score"
              />
            ) : (
              <EmptyState icon={FileText} title="No sessions yet" description="Pain scores appear after the first session." />
            )}
          </div>
        </Card>

        <div className="grid gap-6 sm:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Progress ratings</h2>
            <p className="mt-1 text-[12.5px] text-muted">Therapist rating, 1 to 5</p>
            <div className="mt-4">
              {data.progress.length ? (
                <BarChart
                  data={data.progress}
                  bars={[{ key: 'value', label: 'Rating' }]}
                  height={170}
                  valueFormat={(v) => `${v} / 5`}
                  tickFormat={(v) => `${v}`}
                  valueLabel="Rating"
                />
              ) : (
                <EmptyState icon={FileText} title="No ratings yet" />
              )}
            </div>
          </Card>

          {data.visitsByClinic.length > 1 ? (
            <Card className="p-5 sm:p-6">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Visits by clinic</h2>
              <p className="mt-1 text-[12.5px] text-muted">The record follows the patient</p>
              <div className="mt-4">
                <BarChart
                  data={data.visitsByClinic}
                  bars={[{ key: 'value', label: 'Visits', color: '#2E9E77' }]}
                  height={170}
                  valueFormat={(v) => `${v}`}
                  tickFormat={(v) => `${v}`}
                  valueLabel="Visits"
                />
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <Card className="p-5 sm:p-6 xl:col-span-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">All activity</h2>
        <p className="mt-1 text-[12.5px] text-muted">Every event, tagged with its clinic</p>

        <ol className="relative mt-5 space-y-4 border-l border-line pl-5">
          {data.timeline.map((item) => (
            <li key={item.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#0B7A55] bg-white"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium leading-snug">{item.title}</p>
                  <p className="mt-0.5 truncate text-[12px] text-muted">{item.detail}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11.5px] text-muted">{fmtShort(item.date)}</p>
                  <Pill tone="grey" className="mt-1 text-[10.5px]">
                    {clinicShort(item.clinicId)}
                  </Pill>
                </div>
              </div>
            </li>
          ))}
        </ol>

        {data.timeline.length === 0 ? (
          <EmptyState icon={FileText} title="Nothing recorded yet" />
        ) : null}
      </Card>
    </div>
  )
}

/* ----------------------------------------------------------- consultations */

function Consultations({ data, onOpen }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Consultations</h2>
        <p className="mt-1 text-[12.5px] text-muted">{data.consultations.length} on record</p>
      </div>
      {data.consultations.length ? (
        <ul className="divide-y divide-line/70">
          {data.consultations.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpen(c)}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-white/70 sm:px-6"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">{c.diagnosis}</p>
                  <p className="mt-0.5 truncate text-[12.5px] text-muted">
                    {fmtDate(c.date)} · {c.doctor} · {clinicShort(c.clinicId)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <StatusPill status={c.status} />
                  <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-[#A0A0A6]" />
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={FileText} title="No consultations yet" description="The first visit creates one." />
      )}
    </Card>
  )
}

function ConsultationDrawer({ consultation, onClose }) {
  if (!consultation) return null
  return (
    <Drawer
      open
      onClose={onClose}
      title="Consultation"
      description={`${fmtDate(consultation.date)} · ${consultation.doctor}`}
      footer={
        <div className="flex justify-end">
          <Button onClick={onClose}>Close</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-[16px] border border-line bg-white p-4">
          <p className="text-[11.5px] text-muted">Diagnosis</p>
          <p className="mt-1 text-[15px] font-medium">{consultation.diagnosis}</p>
          <p className="mt-2 text-[12.5px] text-muted">
            {consultation.type} · {clinicShort(consultation.clinicId)} · {consultation.status}
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-medium">Notes</p>
          <p className="text-[13px] leading-relaxed text-muted">
            Patient reports reduced pain on movement. Range of motion improved since the last visit.
            Continue the prescribed plan and review in two weeks. No red flags. Advised on home
            exercises and posture at the desk.
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-medium">Prescription</p>
          <p className="text-[13px] leading-relaxed text-muted">
            Physiotherapy, {consultation.type === 'Follow-up' ? '8' : '10'} sessions, 3 per week.
            Review after the course.
          </p>
        </div>

        <p className="text-[11.5px] text-muted">Read-only record. A signed note is never overwritten.</p>
      </div>
    </Drawer>
  )
}

/* ---------------------------------------------------------- prescriptions */

function Prescriptions({ data, onView, onPrint, onDownload }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Prescriptions</h2>
        <p className="mt-1 text-[12.5px] text-muted">
          Each change is saved as a new version. Older versions stay on record.
        </p>
      </div>

      {data.prescriptions.length ? (
        <ul className="divide-y divide-line/70">
          {data.prescriptions.map((rx) => (
            <li key={rx.id} className="px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Pill tone={rx.version > 1 ? 'blue' : 'grey'}>v{rx.version}</Pill>
                    <p className="text-[14px] font-medium">
                      {rx.sessions} sessions · {frequencyLabel(rx.frequency)}
                    </p>
                    {rx.revised ? <Pill tone="amber">Revised</Pill> : null}
                  </div>
                  <p className="mt-1 text-[12.5px] text-muted">
                    {fmtDate(rx.date)} · {rx.doctor} · {clinicShort(rx.clinicId)}
                  </p>
                  {rx.therapies?.length ? (
                    <p className="mt-1 text-[12px] text-muted">{rx.therapies.join(' · ')}</p>
                  ) : null}
                  {rx.therapist ? (
                    <p className="mt-0.5 text-[12px] text-muted">Sent to {rx.therapist}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => onView(rx)}>
                    View
                  </Button>
                  <Button size="sm" leftIcon={Download} onClick={() => onDownload(rx)}>
                    Download
                  </Button>
                  <Button size="sm" leftIcon={Printer} onClick={() => onPrint(rx)}>
                    Print
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={FileText} title="No prescriptions yet" description="A doctor writes one after a consultation." />
      )}
    </Card>
  )
}

function PrescriptionModal({ rx, patient, onClose, onPrint }) {
  if (!rx) return null
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Prescription v${rx.version}`}
      description={`${fmtDate(rx.date)} · ${rx.doctor}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          <Button leftIcon={Printer} onClick={onPrint}>
            Print
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-[16px] border border-line bg-white p-4">
          <p className="text-[11.5px] text-muted">Patient</p>
          <p className="mt-1 text-[14px] font-medium">{patient.name}</p>
          <p className="text-[12.5px] text-muted">
            {patient.id} · {patient.mobile}
          </p>
        </div>

        <div className="rounded-[16px] border border-line bg-white p-4">
          <p className="text-[11.5px] text-muted">Plan</p>
          <p className="mt-1 text-[14px] font-medium">Physiotherapy</p>
          <p className="mt-1 text-[13px] text-muted">
            {rx.sessions} sessions, {frequencyLabel(rx.frequency)}. Review after the course.
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-medium">Exercises</p>
          <ul className="space-y-1.5 text-[13px] text-muted">
            <li>· Knee mobilisation, 10 minutes</li>
            <li>· Quadriceps strengthening, 3 sets of 10</li>
            <li>· Balance and gait practice</li>
          </ul>
        </div>

        <p className="text-[11.5px] text-muted">
          Signed by {rx.doctor}. A signed prescription is never overwritten.
        </p>
      </div>
    </Drawer>
  )
}

function PrintPreview({ rx, patient, clinicName, onClose }) {
  const { branding } = useApp()

  useEffect(() => {
    if (!rx) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [rx, onClose])

  if (!rx) return null
  const sheetClinic = clinicsById[rx.clinicId]?.name ?? clinicName
  const brandTitle = branding?.headerTitle || 'Kinesis Physiocare'
  const brandSubtitle = branding?.headerSubtitle || ''
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#14141A]/30 p-4 backdrop-blur-[2px] sm:p-8">
      <div className="mx-auto max-w-[820px]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-white">A4 preview</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" variant="white" leftIcon={Printer} onClick={() => window.print()}>
              Print
            </Button>
          </div>
        </div>

        <div className="print-sheet mx-auto min-h-[900px] w-full rounded-[6px] bg-white p-8 shadow-[0_30px_80px_-30px_rgba(16,16,20,0.6)] sm:p-12">
          <div className="flex items-start justify-between border-b border-[#E5E5E8] pb-5">
            <div className="flex items-start gap-3">
              {branding?.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt={brandTitle}
                  className="h-10 w-10 shrink-0 rounded-[10px] object-cover"
                />
              ) : null}
              <div>
                <p className="text-[18px] font-semibold tracking-[-0.01em]">{brandTitle}</p>
                {brandSubtitle ? (
                  <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">{brandSubtitle}</p>
                ) : null}
                <p className="mt-1 text-[12px] text-[#6E6E73]">{sheetClinic}</p>
              </div>
            </div>
            <div className="text-right text-[12px] text-[#6E6E73]">
              <p>Prescription v{rx.version}</p>
              <p>{fmtDate(rx.date)}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-[12.5px]">
            <div>
              <p className="text-[#6E6E73]">Patient</p>
              <p className="mt-0.5 font-medium">{patient.name}</p>
              <p className="text-[#6E6E73]">
                {patient.id} · {patient.mobile}
              </p>
            </div>
            <div>
              <p className="text-[#6E6E73]">Doctor</p>
              <p className="mt-0.5 font-medium">{rx.doctor}</p>
              <p className="text-[#6E6E73]">{sheetClinic}</p>
            </div>
          </div>

          <div className="mt-8">
            <p className="text-[13px] font-semibold">Rx</p>
            <table className="mt-2 w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#E5E5E8] text-[#6E6E73]">
                  <th className="py-2 font-medium">Treatment</th>
                  <th className="py-2 font-medium">Frequency</th>
                  <th className="py-2 text-right font-medium">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {rx.therapies?.length ? (
                  rx.therapies.map((therapy, i) => (
                    <tr key={therapy} className="border-b border-[#F0F0F2] last:border-0">
                      <td className="py-2.5">{therapy}</td>
                      <td className="py-2.5">{rx.frequency}</td>
                      <td className="py-2.5 text-right">{i === 0 ? rx.sessions : '—'}</td>
                    </tr>
                  ))
                ) : (
                  <>
                    <tr className="border-b border-[#F0F0F2]">
                      <td className="py-2.5">Physiotherapy and supervised exercise</td>
                      <td className="py-2.5">{frequencyLabel(rx.frequency)}</td>
                      <td className="py-2.5 text-right">{rx.sessions}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5">Home exercise programme</td>
                      <td className="py-2.5">Daily</td>
                      <td className="py-2.5 text-right">—</td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-8">
            <p className="text-[12.5px] font-medium">Advice</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#3A3A42]">
              {rx.recommendations?.trim()
                ? rx.recommendations
                : 'Continue the exercises at home. Stop if pain increases and call the clinic. Review after the prescribed course.'}
            </p>
            {rx.precautions?.trim() ? (
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#3A3A42]">
                <span className="font-medium">Precautions: </span>
                {rx.precautions}
              </p>
            ) : null}
          </div>

          <div className="mt-16 flex items-end justify-between">
            <p className="text-[11.5px] text-[#6E6E73]">
              Generated on 11 Dec 2026 · {brandTitle}
            </p>
            <div className="text-right">
              <div className="h-10 w-40 border-b border-[#C9C9CF]" />
              <p className="mt-1 text-[11.5px] text-[#6E6E73]">{rx.doctor}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- sessions */

function Sessions({ data }) {
  const columns = [
    {
      key: 'date',
      header: 'Date',
      className: 'w-[110px]',
      render: (row) => <span className="font-medium">{fmtShort(row.date)}</span>,
    },
    { key: 'therapist', header: 'Therapist' },
    {
      key: 'pain',
      header: 'Pain',
      className: 'w-[110px]',
      render: (row) => (
        <span className="tabular-nums">
          {row.painBefore} <span className="text-muted">→</span> {row.painAfter}
        </span>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      className: 'w-[110px]',
      render: (row) => (
        <span className="flex items-center gap-1" aria-label={`${row.progress} of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={`h-1.5 w-1.5 rounded-full ${n <= row.progress ? 'bg-[#0B7A55]' : 'bg-[#E1E1E6]'}`}
            />
          ))}
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (row) => <span className="text-[13px] text-muted">{sessionNote(row)}</span>,
    },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Physiotherapy sessions</h2>
        <p className="mt-1 text-[12.5px] text-muted">{data.sessions.length} sessions on record</p>
      </div>
      <Table
        columns={columns}
        rows={data.sessions.slice(0, 30)}
        rowKey="id"
        empty={<EmptyState icon={FileText} title="No sessions yet" description="Session notes appear after each visit." />}
      />
    </Card>
  )
}

/* ----------------------------------------------------------- appointments */

function Appointments({ data }) {
  const upcoming = data.appointments.filter((a) => a.date > NOW).sort((a, b) => a.date - b.date)
  const past = data.appointments.filter((a) => a.date <= NOW)

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Upcoming</h2>
          <p className="mt-1 text-[12.5px] text-muted">{upcoming.length} booked</p>
        </div>
        {upcoming.length ? (
          <ul className="divide-y divide-line/70">
            {upcoming.map((appt) => (
              <AppointmentRow key={appt.id} appt={appt} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={CalendarPlus} title="No upcoming appointments" description="Book the next session from the header." />
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Past</h2>
          <p className="mt-1 text-[12.5px] text-muted">{past.length} visits</p>
        </div>
        <ul className="divide-y divide-line/70">
          {past.slice(0, 20).map((appt) => (
            <AppointmentRow key={appt.id} appt={appt} />
          ))}
        </ul>
      </Card>
    </div>
  )
}

function AppointmentRow({ appt }) {
  const messages = whatsappFor(appt)
  return (
    <li className="px-5 py-3.5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium">
            {fmtShort(appt.date)} · {appt.time} · {appt.type}
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {appt.practitioner} · {clinicShort(appt.clinicId)}
          </p>
        </div>
        <StatusPill status={appt.status} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
        <span>
          Confirmation:{' '}
          <span className={messages.confirmation === 'Sent' ? 'text-[#186B45]' : 'text-[#8A5A10]'}>
            {messages.confirmation}
          </span>
        </span>
        <span>
          Reminder:{' '}
          <span
            className={
              messages.reminder === 'Sent'
                ? 'text-[#186B45]'
                : messages.reminder === 'Cancelled'
                  ? 'text-[#9A2B2B]'
                  : 'text-[#204E9C]'
            }
          >
            {messages.reminder}
          </span>
        </span>
      </div>
    </li>
  )
}

/* ---------------------------------------------------------------- billing */

function Billing({ data }) {
  const columns = [
    {
      key: 'date',
      header: 'Date',
      className: 'w-[110px]',
      render: (row) => <span className="font-medium">{fmtShort(row.date)}</span>,
    },
    { key: 'type', header: 'Charge' },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      className: 'w-[120px]',
      render: (row) => <span className="tabular-nums">{formatInr(row.amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      className: 'w-[110px]',
      render: (row) => <StatusPill status={data.settled.has(row.id) ? 'Paid' : 'Due'} />,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <p className="text-[13px] text-muted">Paid</p>
          <p className="mt-2 text-[26px] font-medium tracking-[-0.02em] tabular-nums">{formatInr(data.paid)}</p>
          <p className="mt-1 text-[12.5px] text-muted">{data.payments.length} payments</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <p className="text-[13px] text-muted">Due</p>
          <p className="mt-2 text-[26px] font-medium tracking-[-0.02em] tabular-nums">{formatInr(data.due)}</p>
          <p className="mt-1 text-[12.5px] text-muted">
            {data.charges.filter((c) => !data.settled.has(c.id)).length} unpaid charges
          </p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Payments over time</h2>
        <p className="mt-1 text-[12.5px] text-muted">Last 6 months</p>
        <div className="mt-4">
          <BarChart
            data={data.monthly}
            bars={[{ key: 'value', label: 'Paid' }]}
            height={180}
            valueLabel="Paid"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Charges</h2>
          <p className="mt-1 text-[12.5px] text-muted">Every visit is billed separately</p>
        </div>
        <Table
          columns={columns}
          rows={data.charges.slice(0, 25)}
          rowKey="id"
          empty={<EmptyState icon={IndianRupee} title="No charges yet" />}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Payments</h2>
          <p className="mt-1 text-[12.5px] text-muted">Cash, UPI and card</p>
        </div>
        <ul className="divide-y divide-line/70">
          {data.payments.slice(0, 20).map((payment) => {
            const reversed = data.reversedPaymentIds?.has(payment.id)
            return (
              <li key={payment.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                <div>
                  <p className={`text-[13.5px] font-medium ${reversed ? 'text-muted line-through' : ''}`}>
                    {formatInr(payment.amount)}
                  </p>
                  <p className="text-[12px] text-muted">
                    {fmtDate(payment.date)} · {payment.mode} · {clinicShort(payment.clinicId)}
                  </p>
                </div>
                <Pill tone={reversed ? 'red' : 'green'}>{reversed ? 'Reversed' : 'Paid'}</Pill>
              </li>
            )
          })}
        </ul>
        {data.payments.length === 0 ? <EmptyState icon={IndianRupee} title="No payments yet" /> : null}
      </Card>
    </div>
  )
}

/* ---------------------------------------------------------------- reports */

function Reports({ patient, notify }) {
  const { reports } = useClinical()
  const [uploadOpen, setUploadOpen] = useState(false)
  const mine = reports
    .filter((report) => report.patientId === patient.id)
    .sort((a, b) => (b.at?.getTime?.() ?? 0) - (a.at?.getTime?.() ?? 0))

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Reports</h2>
          <p className="mt-1 text-[12.5px] text-muted">Files shared by the patient or uploaded by the clinic</p>
        </div>
        <Button leftIcon={Upload} onClick={() => setUploadOpen(true)}>
          Upload report
        </Button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {mine.map((file) => (
          <div key={file.id} className="rounded-[16px] border border-line bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#F1F1F4] text-[#5C5C64]">
                <FileText size={17} strokeWidth={1.5} aria-hidden="true" />
              </span>
              {file.read === false ? <Pill tone="blue">New</Pill> : null}
            </div>
            <p className="mt-3 truncate text-[13.5px] font-medium">{file.file}</p>
            <p className="mt-0.5 text-[12px] text-muted">
              {file.type ?? 'Report'} · {file.date ?? fmtShort(file.at)} {file.size ? `· ${file.size}` : ''}
            </p>
            {file.note ? <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">{file.note}</p> : null}
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => notify(`${file.file} opened`)}>
                View
              </Button>
              <Button size="sm" leftIcon={Download} onClick={() => notify(`${file.file} downloaded`)}>
                Download
              </Button>
            </div>
          </div>
        ))}
      </div>

      {mine.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No reports yet"
          description="X-rays, MRI scans and blood tests uploaded here are shared with the doctor."
          action={
            <Button size="sm" leftIcon={Upload} onClick={() => setUploadOpen(true)}>
              Upload the first report
            </Button>
          }
        />
      ) : null}

      <UploadReportModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        patientId={patient.id}
      />
    </Card>
  )
}

/* --------------------------------------------------------------- activity */

function Activity({ data }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Activity log</h2>
        <p className="mt-1 text-[12.5px] text-muted">Who changed what, and when</p>
      </div>
      <ul className="divide-y divide-line/70">
        {data.activity.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 sm:px-6">
            <div className="min-w-0">
              <p className="text-[13.5px]">
                <span className="font-medium">{entry.actor}</span>{' '}
                <span className="text-muted">{entry.action.toLowerCase()}</span>
              </p>
              <p className="mt-0.5 truncate text-[12px] text-muted">{entry.detail}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <p className="text-[11.5px] text-muted">
                {fmtShort(entry.date)} · {fmtTime(entry.date)}
              </p>
              <Pill tone="grey" className="text-[10.5px]">
                {clinicShort(entry.clinicId)}
              </Pill>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
