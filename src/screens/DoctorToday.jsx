import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  ChevronRight,
  ClipboardSignature,
  FileText,
  PlayCircle,
  Stethoscope,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical, DOCTOR } from '../lib/clinical'
import { usePatientUI } from '../lib/patientUI'
import { consultationsPerDay, newVsFollowUp, planOutcomes } from '../lib/doctorData'
import { NOW } from '../lib/engine'
import { longDate } from '../lib/data'
import {
  Button,
  Card,
  EmptyState,
  HeroMetric,
  Pill,
  StatusPill,
  Table,
  Tabs,
} from '../components/ui'
import { BarChart, DonutChart } from '../components/charts'
import { useState } from 'react'

const CLINIC_LABEL = { noida: 'Clinic A – Noida', ghaziabad: 'Clinic B – Ghaziabad', delhi: 'Clinic C – Delhi' }

const fmtShort = (date) =>
  `${date.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()]}`

const timeOf = (date) =>
  date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const ACTIONABLE = ['Booked', 'Checked in', 'Waiting']

export default function DoctorToday() {
  const navigate = useNavigate()
  const { allAppointments, diary, setAppointmentStatus } = useApp()
  const { drafts, draftList, signed, reports, sessions: extraSessions, markReportRead } = useClinical()
  const { openPatient, notify } = usePatientUI()
  const [tab, setTab] = useState('all')

  const queue = useMemo(
    () =>
      allAppointments
        .filter((a) => a.practitioner === DOCTOR.name && a.clinicId === DOCTOR.clinicId)
        .sort((a, b) => (a.date?.getTime?.() ?? 0) - (b.date?.getTime?.() ?? 0) || a.time.localeCompare(b.time)),
    [allAppointments]
  )

  const patientsToday = queue.filter((a) => !['Cancelled', 'No-show'].includes(a.status)).length
  const seen = queue.filter((a) => a.status === 'Completed').length
  const remaining = queue.filter((a) => ACTIONABLE.includes(a.status)).length
  const toSign = draftList.length
  const unreadReports = reports.filter((r) => !r.read)

  const counts = {
    all: queue.length,
    waiting: queue.filter((a) => ['Booked', 'Checked in', 'Waiting'].includes(a.status)).length,
    completed: queue.filter((a) => a.status === 'Completed').length,
  }

  const filtered = queue.filter((a) => {
    if (tab === 'waiting') return ['Booked', 'Checked in', 'Waiting'].includes(a.status)
    if (tab === 'completed') return a.status === 'Completed'
    return true
  })

  const next = queue.find((a) => ACTIONABLE.includes(a.status)) ?? queue.find((a) => a.status === 'Completed')

  const perDay = useMemo(() => consultationsPerDay(28, diary), [diary])
  const split = useMemo(() => newVsFollowUp(28, diary), [diary])
  const outcomes = useMemo(() => planOutcomes(extraSessions), [extraSessions])

  const hourly = useMemo(() => {
    const hours = Array.from({ length: 12 }, (_, i) => 9 + i)
    return hours.map((hour) => ({
      label: String(hour),
      value: queue.filter((a) => a.hour === hour && a.status !== 'Cancelled').length,
    }))
  }, [queue])

  const start = (appt, label = 'Start consultation') => {
    if (appt.status === 'Booked') setAppointmentStatus(appt.id, 'Checked in')
    navigate(`/consult/${appt.id}`)
    if (label !== 'Continue') notify(`Consultation opened · ${appt.patientName}`)
  }

  const columns = [
    {
      key: 'time',
      header: 'Time',
      className: 'w-[80px]',
      render: (row) => <span className="font-medium tabular-nums">{row.time}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      className: 'w-[32%]',
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => start(row)}
            className="max-w-full truncate rounded text-left font-medium underline-offset-2 hover:underline"
          >
            {row.patientName}
          </button>
          <p className="mt-0.5 truncate text-[12px] text-muted">
            {row.patientId} · {row.mobile}
          </p>
        </div>
      ),
    },
    {
      key: 'visit',
      header: 'Visit',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate">{row.type}</p>
          <p className="truncate text-[12px] text-muted">{row.diagnosis ?? 'First visit'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'w-[130px]',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={row.status} />
          {drafts[row.id] ? <Pill tone="amber">Draft</Pill> : null}
        </div>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <Button
          size="sm"
          onClick={() => start(row, drafts[row.id] ? 'Continue' : 'Start consultation')}
          aria-label={`Open the consultation for ${row.patientName}`}
        >
          {drafts[row.id] ? 'Continue' : row.status === 'Completed' ? 'Review' : 'Start'}
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Today, in one sentence */}
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[14px]">
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0B7A55]" aria-hidden="true" />
          <span className="font-semibold tabular-nums">{patientsToday}</span> patients today.
          <span className="font-semibold tabular-nums">{toSign}</span>{' '}
          {toSign === 1 ? 'prescription' : 'prescriptions'} waiting for your signature.
        </p>
        <div className="flex items-center gap-2">
          <Pill tone="green" dot>
            Live
          </Pill>
          <span className="text-[12px] text-muted">Updated {timeOf(NOW)}</span>
        </div>
      </Card>

      {/* Two hero numbers */}
      <section aria-label="My day at a glance" className="grid gap-6 md:grid-cols-2">
        <HeroMetric
          tone="green"
          label="Patients today"
          value={String(patientsToday)}
          pill={remaining ? `${remaining} to see` : 'Finished'}
          note={`${seen} seen · ${remaining} still to go · ${CLINIC_LABEL[DOCTOR.clinicId]}`}
          spark={hourly.map((h) => h.value)}
        />
        <HeroMetric
          tone="orange"
          label="Prescriptions to sign"
          value={String(toSign)}
          pill={toSign ? 'Needs your signature' : 'All clear'}
          note={
            toSign
              ? `${unreadReports.length} new ${unreadReports.length === 1 ? 'report' : 'reports'} to read too`
              : `${signed.length} signed today`
          }
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Queue */}
        <Card className="overflow-hidden xl:col-span-8">
          <div className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">My queue</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {longDate(NOW)} · {queue.length} appointments
              </p>
            </div>
            <Button
              variant="primary"
              leftIcon={PlayCircle}
              disabled={!next}
              onClick={() => next && start(next)}
            >
              {next ? 'Start next consultation' : 'Queue is clear'}
            </Button>
          </div>

          <div className="px-5 sm:px-6">
            <Tabs
              label="Filter my queue"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'waiting', label: 'To see', count: counts.waiting },
                { value: 'completed', label: 'Completed', count: counts.completed },
              ]}
            />
          </div>

          <div className="mt-2">
            <Table
              columns={columns}
              rows={filtered}
              rowKey="id"
              empty={
                <EmptyState
                  icon={CalendarDays}
                  title="Nothing in this filter"
                  description="Switch back to all appointments to see the rest of the day."
                  action={
                    <Button size="sm" onClick={() => setTab('all')}>
                      Show all
                    </Button>
                  }
                />
              }
            />
          </div>

          <div className="border-t border-line px-5 py-3 sm:px-6">
            <p className="text-[12px] text-muted">
              Click a patient to open the consultation. The record autosaves while you type.
            </p>
          </div>
        </Card>

        {/* Needs attention */}
        <Card className="overflow-hidden xl:col-span-4">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Needs attention</h2>
            <Pill tone="amber">{toSign + unreadReports.length}</Pill>
          </div>

          <div className="px-5 pb-5">
            <div className="mt-2 flex items-center gap-2 text-[12px] font-medium text-muted">
              <ClipboardSignature size={14} strokeWidth={1.5} aria-hidden="true" />
              Unsigned prescriptions
            </div>
            {draftList.length ? (
              <ul className="mt-2 space-y-2">
                {draftList.map((draft) => {
                  const appt = queue.find((a) => a.id === draft.appointmentId)
                  return (
                    <li
                      key={draft.appointmentId}
                      className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-white px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">{draft.patientName}</p>
                        <p className="text-[11.5px] text-muted">
                          {appt ? `${appt.time} · ` : ''}v{draft.version} draft · {draft.fields.assessment || 'No diagnosis yet'}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => navigate(`/consult/${draft.appointmentId}`)}>
                        Sign
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-2 rounded-[14px] border border-line bg-white px-3.5 py-3 text-[12.5px] text-muted">
                Every prescription is signed.
              </p>
            )}

            <div className="mt-4 flex items-center gap-2 text-[12px] font-medium text-muted">
              <FileText size={14} strokeWidth={1.5} aria-hidden="true" />
              New reports for my patients
            </div>
            {unreadReports.length ? (
              <ul className="mt-2 space-y-2">
                {unreadReports.map((report) => (
                  <li
                    key={report.id}
                    className="rounded-[14px] border border-line bg-white px-3.5 py-2.5"
                  >
                    <p className="truncate text-[13px] font-medium">{report.file}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-muted">
                      {report.patientName} · {fmtShort(report.at)} · {report.note}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          markReportRead(report.id)
                          notify('Report marked as seen')
                        }}
                      >
                        Mark as seen
                      </Button>
                      <Button size="sm" onClick={() => openPatient(report.patientId)}>
                        Open profile
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-[14px] border border-line bg-white px-3.5 py-3 text-[12.5px] text-muted">
                No new reports.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">My consultations per day</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Last 4 weeks · {perDay.reduce((sum, d) => sum + d.value, 0)} consultations
              </p>
            </div>
            <Pill tone="grey">{CLINIC_LABEL[DOCTOR.clinicId]}</Pill>
          </div>
          <div className="mt-5">
            <BarChart
              data={perDay}
              bars={[{ key: 'value', label: 'Consultations' }]}
              height={200}
              valueFormat={(v) => `${v}`}
              tickFormat={(v) => `${v}`}
              valueLabel="Consultations"
              highlight={perDay[perDay.length - 1].label}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">New and follow-up patients</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Last 4 weeks · {split.fresh + split.follow} patients
          </p>
          <div className="mt-4">
            {split.fresh + split.follow ? (
              <DonutChart
                data={[
                  { name: 'New patients', value: split.fresh },
                  { name: 'Follow-up', value: split.follow },
                ]}
                centerLabel="Patients"
                height={160}
                valueFormat={(v) => `${v}`}
                centerFormat={(v) => `${v}`}
              />
            ) : (
              <EmptyState icon={Stethoscope} title="No consultations yet" />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-7">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Outcomes of my patients’ plans</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Average pain score, 0 to 10 · {outcomes.count} active plans
          </p>
          <div className="mt-5">
            <BarChart
              data={outcomes.rows}
              bars={[{ key: 'value', label: 'Pain score', color: '#2E9E77' }]}
              horizontal
              height={150}
              valueFormat={(v) => `${v.toFixed(1)} / 10`}
              tickFormat={(v) => `${v}`}
              valueLabel="Pain score"
              barSize={20}
            />
          </div>
          <p className="mt-3 text-[12px] text-muted">
            {outcomes.count
              ? `Pain is ${Math.max(0, outcomes.rows[0].value - outcomes.rows[1].value).toFixed(1)} points lower than at the start of the plan.`
              : 'No plan has sessions yet.'}
          </p>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Sent to the therapy team</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Signed prescriptions land in the therapist’s list
              </p>
            </div>
            <Pill tone="grey">{signed.length}</Pill>
          </div>

          {signed.length ? (
            <ul className="mt-4 divide-y divide-line/70">
              {signed
                .slice()
                .reverse()
                .map((rx) => (
                  <li key={rx.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {rx.patientName}{' '}
                        <span className="font-normal text-muted">· v{rx.version}</span>
                      </p>
                      <p className="truncate text-[11.5px] text-muted">
                        {rx.therapist} · {rx.sessions} sessions · {rx.frequency}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPatient(rx.patientId)}
                      aria-label={`Open ${rx.patientName}`}
                      className="mt-0.5 shrink-0 text-[#A0A0A6] hover:text-ink"
                    >
                      <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <EmptyState
              icon={ClipboardSignature}
              title="Nothing signed yet"
              description="Signing a prescription sends it to the therapist you pick."
            />
          )}
        </Card>
      </div>
    </div>
  )
}
