import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Copy,
  IndianRupee,
  MessageCircle,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { usePatientUI } from '../lib/patientUI'
import { periodRange, todayQueue } from '../lib/analytics'
import { buildBillingLedger } from '../lib/billing'
import { metricSpark } from '../lib/dashboard'
import { NOW, formatInr } from '../lib/engine'
import {
  Button,
  Card,
  EmptyState,
  HeroMetric,
  Modal,
  Pill,
  StatusPill,
  Table,
  Tabs,
} from '../components/ui'
import { BarChart, DonutChart, PractitionerTimeline } from '../components/charts'
import { NewAppointmentModal, RecordPaymentModal } from '../components/patientActions'

const NEXT_STATUS = { Booked: 'Checked in', 'Checked in': 'Completed' }
const NEXT_LABEL = { Booked: 'Check in', 'Checked in': 'Complete' }
const QUEUE_ORDER = { 'Checked in': 0, Booked: 1, Completed: 2, 'No-show': 3, Cancelled: 4 }

const CLINIC_SHORT = { noida: 'Noida', ghaziabad: 'Ghaziabad', delhi: 'Delhi' }

export default function ReceptionistToday() {
  const {
    clinicId,
    appointments,
    setAppointmentStatus,
    bookAppointment,
    payments,
    extraPayments,
    paymentReversals,
    overrides,
    addPayment,
    confirmAppointment,
  } = useApp()
  const { duplicates, openPatient, openDuplicate, openRegister, notify } = usePatientUI()
  const [tab, setTab] = useState('all')
  const [attention, setAttention] = useState(null)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [bookingOpen, setBookingOpen] = useState(false)

  const base = useMemo(() => todayQueue(clinicId), [clinicId])
  const metaById = useMemo(() => new Map(base.rows.map((row) => [row.id, row])), [base])
  const ledger = useMemo(
    () =>
      buildBillingLedger({
        clinicId,
        extraPayments,
        reversals: paymentReversals,
        overrides,
      }),
    [clinicId, extraPayments, paymentReversals, overrides]
  )

  const rows = useMemo(
    () =>
      appointments
        .map((appt) => {
          const meta = metaById.get(appt.id)
          return {
            ...appt,
            patient: meta?.patient,
            due: ledger.patientsByPatient.get(appt.patientId)?.amount ?? 0,
            visitLabel:
              meta?.visitLabel ??
              (appt.type === 'Physiotherapy' ? 'Physio · new session' : appt.type),
          }
        })
        .sort((a, b) => {
          const order = (QUEUE_ORDER[a.status] ?? 5) - (QUEUE_ORDER[b.status] ?? 5)
          return order !== 0 ? order : (a.time ?? '').localeCompare(b.time ?? '')
        }),
    [appointments, metaById, ledger]
  )

  const counts = {
    all: rows.length,
    waiting: rows.filter((r) => r.status === 'Booked').length,
    checked: rows.filter((r) => r.status === 'Checked in').length,
    completed: rows.filter((r) => r.status === 'Completed').length,
  }

  const filtered = rows.filter((r) => {
    if (tab === 'waiting') return r.status === 'Booked'
    if (tab === 'checked') return r.status === 'Checked in'
    if (tab === 'completed') return r.status === 'Completed'
    return true
  })

  const duesToday = useMemo(() => {
    const seen = new Map()
    for (const row of rows) {
      if (row.due > 0 && !seen.has(row.patientId)) {
        seen.set(row.patientId, {
          id: row.patientId,
          name: row.patientName,
          time: row.time,
          due: row.due,
          mobile: row.mobile,
        })
      }
    }
    return [...seen.values()].sort((a, b) => b.due - a.due)
  }, [rows])

  const paymentOptions = useMemo(() => {
    const map = new Map()
    for (const row of rows) if (!map.has(row.patientId)) map.set(row.patientId, row)
    return [...map.values()].map((row) => ({
      id: row.patientId,
      name: row.patientName,
      meta: `${row.time} · ${row.due > 0 ? `${formatInr(row.due)} due` : 'no dues'}`,
      clinicId: row.clinicId,
    }))
  }, [rows])

  const unconfirmed = rows.filter((r) => r.status === 'Booked' && r.confirmed === false)

  const collectedToday = payments.reduce((sum, p) => sum + p.amount, 0)
  const completed = counts.completed
  const nextUp = rows.find((r) => r.status === 'Checked in') ?? rows.find((r) => r.status === 'Booked')

  const hourly = useMemo(() => {
    const hours = Array.from({ length: 12 }, (_, i) => 9 + i)
    return hours.map((hour) => ({
      label: String(hour),
      value: rows.filter((r) => r.hour === hour && r.status !== 'Cancelled').length,
    }))
  }, [rows])

  const collectedSpark = useMemo(() => {
    const range = periodRange('week')
    return metricSpark({
      clinicId,
      from: range.from,
      to: range.to,
      bucket: 'day',
      metric: 'collections',
      extraPayments,
      reversals: paymentReversals,
    })
  }, [clinicId, extraPayments, paymentReversals])

  const practitionerRows = useMemo(() => {
    const map = new Map()
    for (const row of rows) {
      if (!row.practitioner) continue
      if (!map.has(row.practitioner)) map.set(row.practitioner, [])
      map.get(row.practitioner).push(row)
    }
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 5)
      .map(([name, items]) => ({
        name,
        items: items.map((a) => ({
          id: a.id,
          label: a.patientName,
          time: a.time,
          status: a.status,
          start: (a.hour ?? Number((a.time ?? '9').slice(0, 2))) + (a.date?.getMinutes?.() ?? 0) / 60,
          end: (a.hour ?? 9) + (a.date?.getMinutes?.() ?? 0) / 60 + 0.5,
        })),
      }))
  }, [rows])

  const modes = useMemo(() => {
    const map = new Map()
    for (const p of payments) map.set(p.mode, (map.get(p.mode) ?? 0) + p.amount)
    return ['UPI', 'Card', 'Cash']
      .filter((m) => map.get(m))
      .map((m) => ({ name: m, value: Math.round(map.get(m)) }))
  }, [payments])

  const statusControl = (row) => {
    const next = NEXT_STATUS[row.status]
    if (!next) return <StatusPill status={row.status} />
    return (
      <button
        type="button"
        onClick={() => {
          setAppointmentStatus(row.id, next)
          notify(`${row.patientName} · ${next.toLowerCase()}`)
        }}
        title={`Mark as ${next}`}
        aria-label={`${NEXT_LABEL[row.status]} ${row.patientName}`}
        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full"
      >
        <StatusPill status={row.status} />
        <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" className="ml-1 text-[#A0A0A6]" />
      </button>
    )
  }

  const columns = [
    {
      key: 'time',
      header: 'Time',
      className: 'w-[78px]',
      render: (row) => <span className="font-medium tabular-nums">{row.time}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      className: 'w-[34%]',
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => openPatient(row.patientId)}
            className="max-w-full truncate rounded text-left font-medium underline-offset-2 hover:underline"
          >
            {row.patientName}
          </button>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-muted">
            <span className="truncate">{row.mobile}</span>
            {row.due > 0 ? (
              <Pill tone="amber" className="shrink-0 text-[10.5px]">
                {formatInr(row.due)} due
              </Pill>
            ) : null}
          </p>
        </div>
      ),
    },
    {
      key: 'visit',
      header: 'Visit',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate">{row.visitLabel}</p>
          <p className="truncate text-[12px] text-muted">{row.practitioner}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'w-[150px]',
      render: (row) => statusControl(row),
    },
  ]

  const summaryParts = [
    { value: counts.all, text: counts.all === 1 ? 'appointment today' : 'appointments today' },
    { value: counts.checked, text: 'checked in' },
    { value: duesToday.length, text: duesToday.length === 1 ? 'patient with dues' : 'patients with dues' },
  ]

  return (
    <div className="space-y-6">
      {/* Today summary */}
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[13.5px] text-muted">
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0B7A55]" aria-hidden="true" />
          {summaryParts.map((part, i) => (
            <span key={part.text}>
              <span className="font-semibold text-ink tabular-nums">{part.value}</span> {part.text}
              {i < summaryParts.length - 1 ? (
                <span className="px-1.5 text-[#C4C4CA]" aria-hidden="true">
                  ·
                </span>
              ) : null}
            </span>
          ))}
        </p>
        <div className="flex items-center gap-2">
          <Pill tone="green" dot>
            Live
          </Pill>
          <span className="text-[12px] text-muted">
            Updated{' '}
            {NOW.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </Card>

      {/* Two hero numbers */}
      <section aria-label="Today at a glance" className="grid gap-6 md:grid-cols-2">
        <HeroMetric
          tone="green"
          label="Appointments today"
          value={String(counts.all)}
          pill={counts.all > 20 ? 'Busy day' : 'On track'}
          note={`${completed} completed · ${counts.waiting} still to check in`}
          spark={hourly.map((h) => h.value)}
        />
        <HeroMetric
          tone="orange"
          label="Collected today"
          value={formatInr(collectedToday)}
          pill={collectedToday > 0 ? 'On track' : 'No payments yet'}
          note={`${payments.length} payments · ${modes.map((m) => m.name).join(', ') || 'none yet'}`}
          spark={collectedSpark}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Queue */}
        <Card className="overflow-hidden xl:col-span-8">
          <div className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Live queue</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {nextUp ? (
                  <>
                    Next: <span className="text-ink">{nextUp.patientName}</span> at {nextUp.time}
                  </>
                ) : (
                  'Everyone is seen for today'
                )}
              </p>
            </div>
            <Button size="sm" leftIcon={UserPlus} onClick={openRegister}>
              Register patient
            </Button>
          </div>

          <div className="px-5 sm:px-6">
            <Tabs
              label="Filter the queue"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'waiting', label: 'Waiting', count: counts.waiting },
                { value: 'checked', label: 'Checked in', count: counts.checked },
                { value: 'completed', label: 'Completed', count: counts.completed },
              ]}
            />
          </div>

          <div className="mt-2 hidden sm:block">
            <Table
              columns={columns}
              rows={filtered}
              rowKey="id"
              empty={
                <EmptyState
                  icon={CalendarDays}
                  title="Nothing in this filter"
                  description={
                    tab === 'waiting'
                      ? 'No patient is waiting to check in right now.'
                      : 'Try another status to see the rest of the day.'
                  }
                  action={
                    <Button size="sm" onClick={() => setTab('all')}>
                      Show all
                    </Button>
                  }
                />
              }
            />
          </div>

          {/* Phones get a list, so the status control stays on screen. */}
          <ul className="mt-2 divide-y divide-line/70 sm:hidden">
            {filtered.length ? (
              filtered.map((row) => (
                <li key={row.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] tabular-nums text-muted">{row.time}</p>
                      <button
                        type="button"
                        onClick={() => openPatient(row.patientId)}
                        className="mt-0.5 block max-w-full truncate text-left text-[14px] font-medium"
                      >
                        {row.patientName}
                      </button>
                      <p className="mt-0.5 truncate text-[12px] text-muted">{row.visitLabel}</p>
                      <p className="truncate text-[12px] text-muted">{row.practitioner}</p>
                      {row.due > 0 ? (
                        <Pill tone="amber" className="mt-1.5 text-[10.5px]">
                          {formatInr(row.due)} due
                        </Pill>
                      ) : null}
                    </div>
                    {statusControl(row)}
                  </div>
                </li>
              ))
            ) : (
              <li>
                <EmptyState
                  icon={CalendarDays}
                  title="Nothing in this filter"
                  description="Try another status to see the rest of the day."
                  action={
                    <Button size="sm" onClick={() => setTab('all')}>
                      Show all
                    </Button>
                  }
                />
              </li>
            )}
          </ul>

          <div className="border-t border-line px-5 py-3 sm:px-6">
            <p className="text-[12px] text-muted">
              Click a patient’s status to move it forward. Click a name to open the profile.
            </p>
          </div>
        </Card>

        {/* Needs attention + quick actions */}
        <div className="space-y-6 xl:col-span-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Needs attention</h2>
              <Pill tone="amber">
                {duesToday.length + duplicates.length + unconfirmed.length}
              </Pill>
            </div>

            <ul className="px-2 pb-2">
              <AttentionRow
                icon={Wallet}
                title={`${duesToday.length} ${duesToday.length === 1 ? 'patient' : 'patients'} with dues visiting today`}
                detail={
                  duesToday.length
                    ? `${formatInr(duesToday.reduce((s, p) => s + p.due, 0))} outstanding`
                    : 'No dues on today’s list'
                }
                onClick={() => setAttention('dues')}
                disabled={!duesToday.length}
              />
              <AttentionRow
                icon={Copy}
                title={`${duplicates.length} possible duplicate ${duplicates.length === 1 ? 'record' : 'records'}`}
                detail={duplicates.length ? 'Same mobile number, different name' : 'Nothing to review'}
                onClick={() => setAttention('duplicates')}
                disabled={!duplicates.length}
              />
              <AttentionRow
                icon={MessageCircle}
                title={`${unconfirmed.length} ${unconfirmed.length === 1 ? 'appointment' : 'appointments'} not confirmed`}
                detail={unconfirmed.length ? 'No WhatsApp confirmation yet' : 'All confirmed'}
                onClick={() => setAttention('unconfirmed')}
                disabled={!unconfirmed.length}
              />
            </ul>
          </Card>

          <Card className="px-5 py-5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Quick actions</h2>
            <div className="mt-4 space-y-2">
              <Button variant="primary" className="w-full justify-start" leftIcon={CalendarPlus} onClick={() => setBookingOpen(true)}>
                New appointment
              </Button>
              <Button className="w-full justify-start" leftIcon={UserPlus} onClick={openRegister}>
                Register patient
              </Button>
              <Button
                className="w-full justify-start"
                leftIcon={IndianRupee}
                onClick={() => setPaymentOpen(true)}
              >
                Record payment
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Appointments by hour</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Today · peak {hourly.reduce((best, h) => (h.value > best.value ? h : best), hourly[0]).label}:00
              </p>
            </div>
            <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <span className="h-2 w-2 rounded-full bg-[#0B7A55]" aria-hidden="true" />
              Current hour
            </span>
          </div>
          <div className="mt-5">
            <BarChart
              data={hourly}
              bars={[{ key: 'value', label: 'Appointments' }]}
              height={200}
              valueFormat={(v) => `${v}`}
              tickFormat={(v) => `${v}`}
              valueLabel="Appointments"
              highlight={String(NOW.getHours())}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-4">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Payments today</h2>
          <p className="mt-1 text-[12.5px] text-muted">Cash, UPI and card · {payments.length} payments</p>
          <div className="mt-4">
            {modes.length ? (
              <DonutChart
                data={modes}
                total={collectedToday}
                centerLabel="Collected"
                height={148}
                centerFormat={formatInr}
              />
            ) : (
              <EmptyState icon={IndianRupee} title="No payments yet" description="Record the first payment of the day." />
            )}
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">The day by practitioner</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {rows.length} appointments · {practitionerRows.length} practitioners · bar colour is the status
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {['Completed', 'Checked in', 'Booked', 'No-show'].map((status) => (
              <span key={status} className="flex items-center gap-1.5 text-[11.5px] text-muted">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{
                    background:
                      { Completed: '#0B6150', 'Checked in': '#2E9E77', Booked: '#2A5BB5', 'No-show': '#B23A3A' }[
                        status
                      ],
                  }}
                />
                {status}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <PractitionerTimeline
            rows={practitionerRows}
            now={NOW.getHours() + NOW.getMinutes() / 60}
            start={9}
            end={20}
          />
        </div>
      </Card>

      <AttentionModal
        kind={attention}
        onClose={() => setAttention(null)}
        dues={duesToday}
        duplicates={duplicates}
        unconfirmed={unconfirmed}
        onOpenPatient={(id) => {
          setAttention(null)
          openPatient(id)
        }}
        onReviewDuplicate={(primaryId, duplicateId) => {
          setAttention(null)
          openDuplicate(primaryId, duplicateId)
        }}
        onRemind={(row) => {
          confirmAppointment(row.id)
          notify(`Reminder sent to ${row.patientName}`)
        }}
      />

      <RecordPaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        options={paymentOptions}
        onSave={(payment) => {
          addPayment(payment)
          notify(`${formatInr(payment.amount)} recorded via ${payment.mode}`)
          setPaymentOpen(false)
        }}
      />

      <NewAppointmentModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        clinicId={clinicId}
        onSave={(appt) => {
          bookAppointment(appt)
          notify(`Appointment booked for ${appt.patientName}`)
          setBookingOpen(false)
          setTab('waiting')
        }}
      />
    </div>
  )
}

function AttentionRow({ icon: Icon, title, detail, onClick, disabled }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left transition-colors hover:bg-[#F5F5F7] disabled:cursor-default disabled:hover:bg-transparent"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F1F1F4] text-[#5C5C64]">
          <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium leading-snug">{title}</span>
          <span className="mt-0.5 block truncate text-[12px] text-muted">{detail}</span>
        </span>
        {disabled ? null : (
          <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-[#A0A0A6]" />
        )}
      </button>
    </li>
  )
}

function AttentionModal({
  kind,
  onClose,
  dues,
  duplicates,
  unconfirmed,
  onOpenPatient,
  onReviewDuplicate,
  onRemind,
}) {
  const titles = {
    dues: 'Patients with dues visiting today',
    duplicates: 'Possible duplicate records',
    unconfirmed: 'Appointments not confirmed',
  }

  return (
    <Modal
      open={Boolean(kind)}
      onClose={onClose}
      title={titles[kind] ?? 'Needs attention'}
      description={
        kind === 'duplicates'
          ? 'These records share a mobile number. Review before registering again.'
          : kind === 'unconfirmed'
            ? 'The patient has not received a WhatsApp confirmation yet.'
            : 'Collected nothing yet on these visits. Open the profile to record a payment.'
      }
      footer={<Button onClick={onClose}>Close</Button>}
    >
      <div className="max-h-[46vh] space-y-2 overflow-y-auto scroll-thin">
        {kind === 'dues'
          ? dues.map((patient) => (
              <div
                key={patient.id}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{patient.name}</p>
                  <p className="text-[12px] text-muted">
                    {patient.time} · {patient.id} · {formatInr(patient.due)} due
                  </p>
                </div>
                <Button size="sm" onClick={() => onOpenPatient(patient.id)}>
                  Open profile
                </Button>
              </div>
            ))
          : null}

        {kind === 'duplicates'
          ? duplicates.map((pair) => (
              <div key={pair.duplicate.id} className="rounded-[14px] border border-line bg-white px-4 py-3">
                <p className="text-[13px] leading-relaxed">
                  <span className="font-medium">{pair.duplicate.name}</span> ({pair.duplicate.id}) matches{' '}
                  <span className="font-medium">{pair.primary.name}</span> ({pair.primary.id})
                </p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {pair.reason} · {pair.duplicate.mobile}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => onReviewDuplicate(pair.primary.id, pair.duplicate.id)}
                  >
                    Review duplicate
                  </Button>
                  <Button size="sm" onClick={() => onOpenPatient(pair.primary.id)}>
                    Open original
                  </Button>
                </div>
              </div>
            ))
          : null}

        {kind === 'unconfirmed'
          ? unconfirmed.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{row.patientName}</p>
                  <p className="text-[12px] text-muted">
                    {row.time} · {row.visitLabel} · {row.mobile}
                  </p>
                </div>
                <Button size="sm" onClick={() => onRemind(row)}>
                  Send reminder
                </Button>
              </div>
            ))
          : null}
      </div>
    </Modal>
  )
}
