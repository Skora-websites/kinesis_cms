import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ClipboardSignature,
  FileText,
  History,
  Loader2,
  Lock,
  Minus,
  Plus,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { usePatientUI, ageFrom } from '../lib/patientUI'
import {
  DOCTOR,
  FREQUENCIES,
  THERAPIES,
  makeDraft,
  useClinical,
} from '../lib/clinical'
import {
  NOW,
  consultations as allConsultations,
  patients as enginePatients,
  plans,
  prescriptions as seededPrescriptions,
  sessions as allSessions,
} from '../lib/engine'
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  Field,
  Input,
  Pill,
  Select,
  StatusPill,
  inputClass,
} from '../components/ui'
import { ProgressBar, TrendChart } from '../components/charts'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fmtDate = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
const fmtShort = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`
const timeOf = (date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const CLINIC_LABEL = {
  noida: 'Clinic A – Noida',
  ghaziabad: 'Clinic B – Ghaziabad',
  delhi: 'Clinic C – Delhi',
}

const areaClass = `${inputClass} h-auto min-h-[90px] resize-none py-2.5 leading-relaxed`

export default function Consultation() {
  const { appointmentId } = useParams()
  const { allAppointments } = useApp()
  const navigate = useNavigate()
  const appt = allAppointments.find((a) => a.id === appointmentId)

  if (!appt) {
    return (
      <Card className="overflow-hidden">
        <EmptyState
          icon={ClipboardSignature}
          title="This appointment is not open"
          description="It may belong to another day. Open a patient from today’s queue."
          action={
            <Button leftIcon={ArrowLeft} onClick={() => navigate('/')}>
              Back to my queue
            </Button>
          }
        />
      </Card>
    )
  }

  return <ConsultationView key={appt.id} appt={appt} />
}

function ConsultationView({ appt }) {
  const navigate = useNavigate()
  const { setAppointmentStatus } = useApp()
  const clinical = useClinical()
  const { notify, openPatient } = usePatientUI()

  const patient =
    enginePatients.find((p) => p.id === appt.patientId) ?? {
      id: appt.patientId,
      name: appt.patientName,
      mobile: appt.mobile,
      firstVisitClinicName: CLINIC_LABEL[appt.clinicId],
      consent: true,
    }

  const plan = plans.find((p) => p.patientId === appt.patientId)
  const mySessions = useMemo(
    () =>
      allSessions
        .filter((s) => s.patientId === appt.patientId)
        .sort((a, b) => a.date - b.date),
    [appt.patientId]
  )
  const previous = useMemo(
    () =>
      allConsultations
        .filter((c) => c.patientId === appt.patientId && c.date < appt.date)
        .sort((a, b) => b.date - a.date)
        .slice(0, 3),
    [appt]
  )
  const patientReports = clinical.reports.filter((r) => r.patientId === appt.patientId)

  const draft = clinical.draftFor(appt.id)
  const signedRx = clinical.signedForAppointment(appt.id)
  const readOnly = Boolean(signedRx) && !draft
  const version = draft?.version ?? signedRx?.version ?? clinical.nextVersion(appt.patientId)

  const seed = draft ?? (signedRx
    ? {
        fields: {
          complaints: signedRx.complaints ?? '',
          findings: signedRx.findings ?? '',
          assessment: signedRx.assessment ?? '',
          recommendations: signedRx.recommendations ?? '',
        },
        plan: {
          sessions: signedRx.sessions,
          frequency: signedRx.frequency,
          therapies: signedRx.therapies ?? [],
          precautions: signedRx.precautions ?? '',
          notes: signedRx.notes ?? '',
          therapist: signedRx.therapist ?? '',
        },
      }
    : makeDraft(appt, version))

  const [fields, setFields] = useState(seed.fields)
  const [planDraft, setPlanDraft] = useState(seed.plan)
  const [saveState, setSaveState] = useState('saved')
  const [historyOpen, setHistoryOpen] = useState(false)
  const touched = useRef(false)

  // Autosave: 700 ms after the last keystroke.
  useEffect(() => {
    if (readOnly) return undefined
    if (!touched.current) {
      touched.current = true
      return undefined
    }
    setSaveState('saving')
    const timer = window.setTimeout(() => {
      clinical.saveDraft({
        appointmentId: appt.id,
        patientId: appt.patientId,
        patientName: appt.patientName,
        clinicId: appt.clinicId,
        version,
        fields,
        plan: planDraft,
      })
      setSaveState('saved')
    }, 700)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, planDraft, readOnly, version])

  const canSign = fields.assessment.trim().length > 0 && Number(planDraft.sessions) > 0

  const sign = () => {
    if (!canSign) return
    clinical.signPrescription({
      id: `RXS-${appt.id}-v${version}`,
      appointmentId: appt.id,
      patientId: appt.patientId,
      patientName: appt.patientName,
      doctor: DOCTOR.name,
      clinicId: appt.clinicId,
      version,
      sessions: planDraft.sessions,
      frequency: planDraft.frequency,
      therapies: planDraft.therapies,
      precautions: planDraft.precautions,
      notes: planDraft.notes,
      therapist: planDraft.therapist,
      complaints: fields.complaints,
      findings: fields.findings,
      assessment: fields.assessment,
      recommendations: fields.recommendations,
    })
    if (['Booked', 'Checked in', 'Waiting'].includes(appt.status)) {
      setAppointmentStatus(appt.id, 'Completed')
    }
    notify(`Prescription v${version} signed · sent to ${planDraft.therapist}`)
  }

  const amend = () => {
    if (!signedRx) return
    const next = {
      appointmentId: appt.id,
      patientId: appt.patientId,
      patientName: appt.patientName,
      clinicId: appt.clinicId,
      version: signedRx.version + 1,
      fields: {
        complaints: signedRx.complaints ?? '',
        findings: signedRx.findings ?? '',
        assessment: signedRx.assessment ?? '',
        recommendations: signedRx.recommendations ?? '',
      },
      plan: {
        sessions: signedRx.sessions,
        frequency: signedRx.frequency,
        therapies: signedRx.therapies ?? [],
        precautions: signedRx.precautions ?? '',
        notes: signedRx.notes ?? '',
        therapist: signedRx.therapist ?? '',
      },
    }
    clinical.saveDraft(next)
    setFields(next.fields)
    setPlanDraft(next.plan)
    notify(`Amending prescription · v${next.version}`)
  }

  const history = useMemo(() => {
    const rows = []
    const base = seededPrescriptions.find((rx) => rx.patientId === appt.patientId)
    if (base) {
      rows.push({
        version: 1,
        date: base.date,
        doctor: base.doctor,
        sessions: base.sessions,
        frequency: base.frequency,
        therapies: [],
        status: 'Signed',
      })
    }
    for (const rx of clinical.signedFor(appt.patientId)) rows.push({ ...rx, status: 'Signed' })
    if (draft) {
      rows.push({
        version: draft.version,
        date: NOW,
        doctor: DOCTOR.name,
        sessions: draft.plan.sessions,
        frequency: draft.plan.frequency,
        therapies: draft.plan.therapies,
        status: 'Draft',
      })
    }
    return rows.sort((a, b) => b.version - a.version)
  }, [clinical, appt.patientId, draft])

  const pain = mySessions.slice(-10).map((s) => ({ label: fmtShort(s.date), value: s.painBefore }))
  const age = ageFrom(patient.dob)

  const toggleTherapy = (therapy) => {
    setPlanDraft((prev) => ({
      ...prev,
      therapies: prev.therapies.includes(therapy)
        ? prev.therapies.filter((t) => t !== therapy)
        : [...prev.therapies, therapy],
    }))
  }

  return (
    <div className="space-y-6">
      {/* Header with the single primary action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button size="sm" variant="quiet" leftIcon={ArrowLeft} onClick={() => navigate('/')}>
          My queue
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {readOnly ? (
            <Pill tone="green" dot>
              Signed · v{version}
            </Pill>
          ) : (
            <span
              aria-live="polite"
              className="flex items-center gap-1.5 text-[12px] text-muted"
            >
              {saveState === 'saving' ? (
                <>
                  <Loader2 size={13} strokeWidth={1.5} className="animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Check size={13} strokeWidth={2} aria-hidden="true" />
                  Saved {timeOf(NOW)}
                </>
              )}
            </span>
          )}

          <Button size="sm" leftIcon={History} onClick={() => setHistoryOpen(true)}>
            Version history
          </Button>

          {readOnly ? (
            <Button variant="primary" onClick={amend}>
              Amend
            </Button>
          ) : (
            <Button variant="primary" leftIcon={Check} onClick={sign} disabled={!canSign}>
              Sign prescription
            </Button>
          )}
        </div>
      </div>

      {/* Who am I seeing */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-ink text-[16px] font-semibold text-white">
              {patient.name
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-light leading-tight tracking-[-0.025em] sm:text-[27px]">
                  {patient.name}
                </h1>
                <StatusPill status={appt.status} />
                {readOnly ? <Pill tone="blue">v{version}</Pill> : <Pill tone="amber">Draft v{version}</Pill>}
              </div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <span>{patient.id}</span>
                <span className="text-[#C4C4CA]">·</span>
                <span>{patient.mobile}</span>
                {age != null ? (
                  <>
                    <span className="text-[#C4C4CA]">·</span>
                    <span>{age} years</span>
                  </>
                ) : null}
                <span className="text-[#C4C4CA]">·</span>
                <span>{CLINIC_LABEL[appt.clinicId]}</span>
              </p>
              <p className="mt-1 text-[12.5px] text-muted">
                {fmtDate(appt.date)} · {appt.time} · {appt.type}
                {appt.diagnosis ? ` · ${appt.diagnosis}` : ''}
              </p>
            </div>
          </div>

          <Button size="sm" onClick={() => openPatient(patient.id)}>
            Open full record
          </Button>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: context */}
        <div className="space-y-6 xl:col-span-5">
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Patient summary</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              {[
                { label: 'Patient ID', value: patient.id },
                { label: 'Mobile', value: patient.mobile },
                { label: 'First visit', value: patient.firstVisitClinicName ?? '—' },
                {
                  label: 'WhatsApp',
                  value: patient.consent === false ? 'Opted out' : 'Agreed',
                },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="text-[11.5px] text-muted">{row.label}</dt>
                  <dd className="mt-0.5 truncate text-[13px] font-medium">{row.value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Previous consultations</h2>
                <p className="mt-1 text-[12px] text-muted">{previous.length} on record</p>
              </div>
              <Button size="sm" onClick={() => openPatient(patient.id)}>
                All
              </Button>
            </div>
            {previous.length ? (
              <ul className="mt-3 divide-y divide-line/70">
                {previous.map((visit) => (
                  <li key={visit.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">{visit.diagnosis}</p>
                      <p className="truncate text-[11.5px] text-muted">
                        {fmtShort(visit.date)} · {visit.doctor} · {visit.type}
                      </p>
                    </div>
                    <Pill tone="grey" className="mt-0.5 shrink-0">
                      {CLINIC_LABEL[visit.clinicId]?.split('–')[1]?.trim() ?? visit.clinicId}
                    </Pill>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[12.5px] text-muted">This is the first visit.</p>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Active plan</h2>
                <p className="mt-1 text-[12px] text-muted">
                  {plan ? `${plan.diagnosis} · ${plan.frequency} / week` : 'No plan yet'}
                </p>
              </div>
              {plan ? <Pill tone={plan.status === 'Active' ? 'green' : 'grey'}>{plan.status}</Pill> : null}
            </div>

            {plan ? (
              <>
                <div className="mt-3">
                  <ProgressBar
                    label="Pain across sessions"
                    value={plan.completed}
                    target={plan.prescribed}
                    caption={`${plan.completed} of ${plan.prescribed} sessions done · latest pain ${
                      mySessions.length ? mySessions[mySessions.length - 1].painBefore : '—'
                    } / 10`}
                  />
                </div>
                <div className="mt-3">
                  {pain.length > 1 ? (
                    <TrendChart
                      data={pain}
                      height={112}
                      valueFormat={(v) => v.toFixed(1)}
                      tickFormat={(v) => `${v}`}
                      valueLabel="Pain score"
                    />
                  ) : (
                    <p className="text-[12.5px] text-muted">Not enough sessions to draw a trend.</p>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-3 text-[12.5px] text-muted">
                Signing this prescription starts the plan.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Latest reports</h2>
            {patientReports.length ? (
              <ul className="mt-3 space-y-2">
                {patientReports.map((report) => (
                  <li
                    key={report.id}
                    className="flex items-start gap-2.5 rounded-[12px] border border-line bg-white px-3 py-2.5"
                  >
                    <FileText size={15} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-[#8A8A90]" />
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium">{report.file}</p>
                      <p className="truncate text-[11.5px] text-muted">
                        {fmtShort(report.at)} · {report.note}
                      </p>
                    </div>
                    {report.read ? null : <Pill tone="amber" className="ml-auto shrink-0">New</Pill>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[12.5px] text-muted">No reports uploaded for this patient.</p>
            )}
          </Card>
        </div>

        {/* Right: notes and prescription */}
        <div className="space-y-6 xl:col-span-7">
          {readOnly ? (
            <Card className="border-[#0B7A55]/25 bg-[#F1F9F4] p-4">
              <div className="flex items-start gap-2.5">
                <Lock size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-[#186B45]" />
                <div>
                  <p className="text-[13.5px] font-medium text-[#143D2C]">
                    Signed v{signedRx.version} on {fmtDate(signedRx.date)}, {timeOf(signedRx.signedAt)}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-[#3D5A4C]">
                    Sent to {signedRx.therapist}’s session list. The note is read-only. Amend makes a
                    new version and keeps this one in the history.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Consultation notes</h2>
                <p className="mt-1 text-[12.5px] text-muted">
                  {readOnly ? 'Signed record, read-only' : 'Autosaves while you type'}
                </p>
              </div>
              {!readOnly && !canSign ? (
                <Pill tone="amber">Add a diagnosis to sign</Pill>
              ) : null}
            </div>

            {readOnly ? (
              <div className="mt-4 space-y-4">
                <ReadOnlyRow label="Complaints" value={fields.complaints} />
                <ReadOnlyRow label="Findings" value={fields.findings} />
                <ReadOnlyRow label="Assessment / diagnosis" value={fields.assessment} />
                <ReadOnlyRow label="Recommendations" value={fields.recommendations} />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <Field label="Complaints" htmlFor="c-complaints">
                  <textarea
                    id="c-complaints"
                    rows={2}
                    value={fields.complaints}
                    onChange={(e) => setFields((f) => ({ ...f, complaints: e.target.value }))}
                    placeholder="What the patient reports today"
                    className={areaClass}
                  />
                </Field>
                <Field label="Findings" htmlFor="c-findings">
                  <textarea
                    id="c-findings"
                    rows={3}
                    value={fields.findings}
                    onChange={(e) => setFields((f) => ({ ...f, findings: e.target.value }))}
                    placeholder="Examination, range of motion, tests"
                    className={areaClass}
                  />
                </Field>
                <Field label="Assessment / diagnosis" htmlFor="c-assessment">
                  <Input
                    id="c-assessment"
                    value={fields.assessment}
                    onChange={(e) => setFields((f) => ({ ...f, assessment: e.target.value }))}
                    placeholder="e.g. Low back pain"
                  />
                </Field>
                <Field label="Recommendations" htmlFor="c-recommendations">
                  <textarea
                    id="c-recommendations"
                    rows={2}
                    value={fields.recommendations}
                    onChange={(e) => setFields((f) => ({ ...f, recommendations: e.target.value }))}
                    placeholder="Advice, home care, review date"
                    className={areaClass}
                  />
                </Field>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">
              Prescription & treatment plan
            </h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {readOnly ? 'Signed plan, read-only' : 'The physiotherapist gets this when you sign'}
            </p>

            <div className="mt-4 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <Field label="Number of sessions" htmlFor="p-sessions">
                  {readOnly ? (
                    <p className="text-[15px] font-semibold tabular-nums">{planDraft.sessions}</p>
                  ) : (
                    <div className="inline-flex items-center rounded-full border border-line bg-white">
                      <button
                        type="button"
                        aria-label="One session fewer"
                        onClick={() =>
                          setPlanDraft((p) => ({ ...p, sessions: Math.max(1, p.sessions - 1) }))
                        }
                        className="flex h-10 w-10 items-center justify-center rounded-full text-[#4A4A52] hover:bg-[#F1F1F4]"
                      >
                        <Minus size={15} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <span
                        id="p-sessions"
                        aria-live="polite"
                        className="w-10 text-center text-[15px] font-semibold tabular-nums"
                      >
                        {planDraft.sessions}
                      </span>
                      <button
                        type="button"
                        aria-label="One session more"
                        onClick={() =>
                          setPlanDraft((p) => ({ ...p, sessions: Math.min(40, p.sessions + 1) }))
                        }
                        className="flex h-10 w-10 items-center justify-center rounded-full text-[#4A4A52] hover:bg-[#F1F1F4]"
                      >
                        <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </Field>

                <Field label="Assign to physiotherapist" htmlFor="p-therapist">
                  {readOnly ? (
                    <p className="text-[13.5px] font-medium">{planDraft.therapist || 'Not assigned'}</p>
                  ) : (
                    <Select
                      id="p-therapist"
                      value={planDraft.therapist}
                      onChange={(e) => setPlanDraft((p) => ({ ...p, therapist: e.target.value }))}
                    >
                      {['Sneha Kulkarni', 'Vikram Rathi', 'Pooja Negi', 'Imran Qureshi', 'Ritu Chawla', 'Aditya Menon'].map(
                        (name) => (
                          <option key={name}>{name}</option>
                        )
                      )}
                    </Select>
                  )}
                </Field>
              </div>

              <div>
                <p className="text-[13px] font-medium text-muted">Frequency</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FREQUENCIES.map((frequency) => (
                    <Chip
                      key={frequency}
                      active={planDraft.frequency === frequency}
                      disabled={readOnly}
                      onClick={() => setPlanDraft((p) => ({ ...p, frequency }))}
                    >
                      {frequency}
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[13px] font-medium text-muted">Therapy types</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {THERAPIES.map((therapy) => (
                    <Chip
                      key={therapy}
                      active={planDraft.therapies.includes(therapy)}
                      disabled={readOnly}
                      onClick={() => toggleTherapy(therapy)}
                    >
                      {therapy}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Precautions" htmlFor="p-precautions">
                  {readOnly ? (
                    <p className="text-[13px] leading-relaxed text-muted">
                      {planDraft.precautions || 'None recorded'}
                    </p>
                  ) : (
                    <textarea
                      id="p-precautions"
                      rows={2}
                      value={planDraft.precautions}
                      onChange={(e) =>
                        setPlanDraft((p) => ({ ...p, precautions: e.target.value }))
                      }
                      placeholder="Avoid loading the knee past 90°"
                      className={areaClass}
                    />
                  )}
                </Field>
                <Field label="Notes for the therapist" htmlFor="p-notes">
                  {readOnly ? (
                    <p className="text-[13px] leading-relaxed text-muted">
                      {planDraft.notes || 'No notes'}
                    </p>
                  ) : (
                    <textarea
                      id="p-notes"
                      rows={2}
                      value={planDraft.notes}
                      onChange={(e) => setPlanDraft((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Start with ultrasound, then exercise"
                      className={areaClass}
                    />
                  )}
                </Field>
              </div>

              {!readOnly ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <p className="text-[12px] text-muted">
                    {planDraft.sessions} sessions · {planDraft.frequency} ·{' '}
                    {planDraft.therapist || 'no therapist yet'}
                  </p>
                  <span className="text-[12px] text-muted">
                    Sign at the top to send this plan.
                  </span>
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Prescription history"
        description={`${patient.name} · every signed version is kept`}
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setHistoryOpen(false)}>Close</Button>
          </div>
        }
      >
        {history.length ? (
          <ol className="space-y-3">
            {history.map((item) => (
              <li key={`${item.version}-${item.status}`} className="rounded-[16px] border border-line bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Pill tone={item.status === 'Draft' ? 'amber' : 'blue'}>v{item.version}</Pill>
                    <span className="text-[12px] font-medium">
                      {item.status === 'Draft' ? 'Draft' : 'Signed'}
                    </span>
                  </div>
                  <span className="text-[11.5px] text-muted">{fmtDate(item.date)}</span>
                </div>
                <p className="mt-2 text-[13.5px] font-medium">
                  {item.sessions} sessions · {item.frequency}
                </p>
                <p className="mt-0.5 text-[12px] text-muted">{item.doctor}</p>
                {item.therapies?.length ? (
                  <p className="mt-1 text-[12px] text-muted">{item.therapies.join(' · ')}</p>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[13px] text-muted">No prescriptions yet.</p>
        )}
      </Drawer>
    </div>
  )
}

function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-[12.5px] font-medium transition-colors disabled:cursor-default ${
        active
          ? 'border-[#0B7A55]/30 bg-[#E4F3EA] text-[#186B45]'
          : 'border-line bg-white text-[#4A4A52] hover:bg-[#F5F5F7]'
      }`}
    >
      {children}
    </button>
  )
}

function ReadOnlyRow({ label, value }) {
  return (
    <div>
      <p className="text-[11.5px] text-muted">{label}</p>
      <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed">
        {value?.trim() ? value : '—'}
      </p>
    </div>
  )
}
