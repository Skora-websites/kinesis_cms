import { useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronRight, PlayCircle, Target } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { usePatientUI } from '../lib/patientUI'
import { NOW } from '../lib/engine'
import { longDate } from '../lib/data'
import {
  PHYSIO,
  fmtShort,
  lastSessionNote,
  painReduction,
  planFor,
  planProgress,
  plansFinishingThisWeek,
  sessionsThisWeek,
} from '../lib/physioData'
import { Button, Card, EmptyState, HeroMetric, Pill, StatusPill } from '../components/ui'
import { BarChart, ProgressBar, ProgressRing, TrendChart } from '../components/charts'

const timeOf = (date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const ACTIVE = ['Booked', 'Checked in', 'Waiting']

export default function PhysioToday() {
  const navigate = useNavigate()
  const { allAppointments } = useApp()
  const { sessions: logged } = useClinical()
  const { openPatient } = usePatientUI()

  const queue = allAppointments
    .filter(
      (a) =>
        a.practitioner === PHYSIO.name &&
        a.clinicId === PHYSIO.clinicId &&
        a.type === 'Physiotherapy'
    )
    .sort((a, b) => (a.date?.getTime?.() ?? 0) - (b.date?.getTime?.() ?? 0) || a.time.localeCompare(b.time))

  const activeQueue = queue.filter((a) => a.status !== 'Cancelled')
  const done = activeQueue.filter((a) => a.status === 'Completed').length
  const toStart = activeQueue.filter((a) => ACTIVE.includes(a.status)).length
  const nextPendingId = activeQueue.find((a) => ACTIVE.includes(a.status))?.id
  const finishing = plansFinishingThisWeek(logged)
  const week = sessionsThisWeek(logged)
  const pain = painReduction(logged)

  const weekTotal = week.reduce((sum, d) => sum + d.value, 0)

  return (
    <div className="space-y-6">
      {/* Today, in one sentence */}
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[14px]">
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0B7A55]" aria-hidden="true" />
          <span className="font-semibold tabular-nums">{activeQueue.length}</span> sessions today.
          <span className="font-semibold tabular-nums">{toStart}</span> still to start.
          <span className="font-semibold tabular-nums">{finishing.length}</span>{' '}
          {finishing.length === 1 ? 'plan finishes' : 'plans finish'} this week.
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
          label="Sessions today"
          value={String(activeQueue.length)}
          pill={toStart ? `${toStart} to go` : 'Finished'}
          note={`${done} completed · ${toStart} still to start · Clinic A – Noida`}
          spark={week.map((d) => d.value)}
        />
        <HeroMetric
          tone="orange"
          label="Plans finishing this week"
          value={String(finishing.length)}
          pill={finishing.length ? 'Check the next step' : 'Nothing due'}
          note={
            finishing.length
              ? finishing
                  .slice(0, 2)
                  .map((plan) => plan.patientName)
                  .join(' · ')
              : 'No plan reaches its last sessions this week'
          }
        />
      </section>

      {/* My patients today */}
      <section aria-labelledby="my-patients" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="my-patients" className="text-[17px] font-semibold tracking-[-0.01em]">
              My patients today
            </h2>
            <p className="mt-1 text-[12.5px] text-muted">{longDate(NOW)} · tap a card to start</p>
          </div>
          <Pill tone="grey">{queue.length} sessions</Pill>
        </div>

        {queue.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {queue.map((appt) => {
              const plan = planFor(appt.patientId)
              const extra = logged.filter((s) => s.patientId === appt.patientId).length
              const progress = planProgress(plan, extra)
              const note = lastSessionNote(appt.patientId, logged)
              const finished = appt.status === 'Completed'

              return (
                <Card
                  as="article"
                  key={appt.id}
                  className="flex flex-col p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium tabular-nums text-muted">
                        {appt.time}
                      </p>
                      <button
                        type="button"
                        onClick={() => openPatient(appt.patientId)}
                        className="mt-1 block max-w-full truncate rounded text-left text-[18px] font-medium leading-tight underline-offset-2 hover:underline"
                      >
                        {appt.patientName}
                      </button>
                      <p className="mt-0.5 truncate text-[12.5px] text-muted">
                        {plan ? plan.diagnosis : appt.diagnosis ?? 'Physiotherapy'}
                      </p>
                    </div>
                    <StatusPill status={appt.status} />
                  </div>

                  <div className="mt-4">
                    <ProgressBar
                      label="Plan progress"
                      value={progress.done}
                      target={progress.total || 10}
                      height={7}
                    />
                  </div>

                  <div className="mt-3 rounded-[12px] bg-[#F5F5F7] px-3 py-2.5">
                    <p className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-muted">
                      Last session
                    </p>
                    <p className="mt-1 max-h-[36px] overflow-hidden text-[12.5px] leading-snug text-[#3A3A42]">
                      {note}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-muted">
                      {plan ? `${plan.frequency}${typeof plan.frequency === 'number' ? '× week' : ''}` : '—'}
                    </span>
                    <Button
                      variant={appt.id === nextPendingId ? 'primary' : 'secondary'}
                      className="min-h-[48px] px-5"
                      disabled={finished || appt.status === 'Cancelled'}
                      leftIcon={finished || appt.status === 'Cancelled' ? undefined : PlayCircle}
                      onClick={() => navigate(`/session/${appt.id}`)}
                      aria-label={`Start the session for ${appt.patientName}`}
                    >
                      {appt.status === 'Cancelled'
                        ? 'Cancelled'
                        : finished
                          ? 'Session done'
                          : 'Start session'}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        ) : (
          <Card className="overflow-hidden">
            <EmptyState
              icon={CalendarDays}
              title="No sessions booked today"
              description="New sessions appear here when the front desk books them."
            />
          </Card>
        )}
      </section>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">My sessions this week</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {fmtShort(new Date(NOW.getTime() - ((NOW.getDay() + 6) % 7) * 86400000))} to today ·{' '}
                {weekTotal} sessions
              </p>
            </div>
            <Pill tone="grey">Clinic A – Noida</Pill>
          </div>
          <div className="mt-5">
            <BarChart
              data={week}
              bars={[{ key: 'value', label: 'Sessions' }]}
              height={200}
              valueFormat={(v) => `${v}`}
              tickFormat={(v) => `${v}`}
              valueLabel="Sessions"
              highlight={week[(NOW.getDay() + 6) % 7].label}
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Average pain reduction</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Across my active patients · {pain.count} sessions in 4 weeks
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-x-3 gap-y-1">
            <p className="text-[40px] font-medium leading-none tracking-[-0.03em] tabular-nums">
              {pain.average.toFixed(1)}
            </p>
            <p className="pb-1 text-[14px] text-muted">points lower per session</p>
          </div>

          <div className="mt-4">
            {pain.trend.length > 1 ? (
              <TrendChart
                data={pain.trend}
                height={96}
                valueFormat={(v) => v.toFixed(1)}
                tickFormat={(v) => `${v}`}
                valueLabel="Pain drop"
              />
            ) : (
              <p className="text-[12.5px] text-muted">Not enough sessions to show a trend.</p>
            )}
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            Weekly average of pain before minus pain after each session.
          </p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Plan completion</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              My active patients · tap a ring to open the patient
            </p>
          </div>
          <Pill tone="grey">{queue.length} patients</Pill>
        </div>

        {queue.length ? (
          <div className="mt-5 flex flex-wrap gap-3">
            {queue.map((appt) => {
              const plan = planFor(appt.patientId)
              const extra = logged.filter((s) => s.patientId === appt.patientId).length
              const progress = planProgress(plan, extra)

              return (
                <button
                  key={appt.id}
                  type="button"
                  onClick={() => openPatient(appt.patientId)}
                  className="flex min-h-[48px] w-[124px] flex-col items-center gap-1 rounded-[16px] px-2 py-2 text-center transition-colors hover:bg-[#F5F5F7] focus-visible:bg-[#F5F5F7]"
                  aria-label={`Open ${appt.patientName}, ${progress.done} of ${progress.total} sessions done`}
                >
                  <ProgressRing
                    value={progress.pct}
                    size={76}
                    stroke={7}
                    center={`${progress.done}/${progress.total || 10}`}
                    label="done"
                  />
                  <span className="w-full truncate text-[12px] font-medium">{appt.patientName}</span>
                  <span className="text-[11px] text-muted">
                    {progress.total ? `${progress.total - progress.done} left` : 'no plan'}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <EmptyState icon={Target} title="No active plans today" />
        )}

        <div className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-[12px] text-muted">
          <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
          Rings show sessions done in the current plan.
        </div>
      </Card>
    </div>
  )
}
