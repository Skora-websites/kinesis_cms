import { useMemo, useState } from 'react'
import { CalendarClock, Info, Target } from 'lucide-react'
import { useDashboardFilters } from '../lib/filters'
import {
  getScope,
  heatmapData,
  painTrend,
  paymentModes,
  periodRange,
  series,
  statusSeries,
  statusSplit,
  therapistLoad,
  todayTimeline,
} from '../lib/analytics'
import { clinicSplit } from '../lib/analytics'
import { formatInr } from '../lib/engine'
import {
  BarChart,
  ChartCard,
  DonutChart,
  Heatmap,
  KpiTile,
  MiniTimeline,
  ProgressBar,
  ProgressRing,
  Segmented,
  STATUS_COLORS,
  TrendChart,
} from '../components/charts'
import FilterBar from '../components/FilterBar'
import { Card, HeroMetric, Pill } from '../components/ui'

const SPAN_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

function Section({ title, note, children, className = '' }) {
  return (
    <section className={className}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {note ? <p className="text-[12.5px] text-muted">{note}</p> : null}
      </div>
      {children}
    </section>
  )
}

function trendFor(span, clinicId) {
  if (span === 'year') {
    const from = new Date(2026, 0, 1)
    const scope = getScope({ clinicId, from, to: new Date(2026, 11, 11, 23, 59, 59) })
    return {
      data: series(scope, 'collections', 'month'),
      comparison: null,
      label: 'Jan–Dec 2026 · monthly',
      empty: scope.payments.length === 0,
    }
  }

  const range = periodRange(span === 'week' ? 'week' : 'month')
  const scope = getScope({ clinicId, from: range.from, to: range.to })
  const previous = getScope({ clinicId, from: range.prevFrom, to: range.prevTo })
  return {
    data: series(scope, 'collections', 'day'),
    comparison: series(previous, 'collections', 'day'),
    label: range.label,
    empty: scope.payments.length === 0,
  }
}

function LibraryBody() {
  const {
    clinicId,
    range,
    scope,
    summary,
    outstanding,
    clinic,
  } = useDashboardFilters()
  const [span, setSpan] = useState('month')

  const trend = useMemo(() => trendFor(span, clinicId), [span, clinicId])

  const collectionsSpark = useMemo(
    () => series(scope, 'collections', 'day').map((d) => d.value).slice(-14),
    [scope]
  )
  const appointmentsSpark = useMemo(
    () => series(scope, 'appointments', 'day').map((d) => d.value).slice(-14),
    [scope]
  )
  const patientsSpark = useMemo(
    () => series(scope, 'newPatients', 'day').map((d) => d.value).slice(-14),
    [scope]
  )

  const clinics = useMemo(() => clinicSplit(scope), [scope])
  const modes = useMemo(() => paymentModes(scope), [scope])
  const therapists = useMemo(() => therapistLoad(scope), [scope])
  const heat = useMemo(() => heatmapData(scope), [scope])
  const pain = useMemo(() => painTrend(scope), [scope])

  const statusBucket = range.length > 45 ? 'month' : 'day'
  const statusRows = useMemo(() => statusSeries(scope, statusBucket), [scope, statusBucket])
  const statusKeys = useMemo(() => statusSplit(scope).map((s) => s.name), [scope])
  const statusBars = statusKeys.map((name) => ({
    key: name,
    label: name,
    color: STATUS_COLORS[name],
  }))

  const timeline = useMemo(() => {
    const today = periodRange('today')
    const todayScope = getScope({ clinicId, from: today.from, to: today.to })
    return todayTimeline(todayScope)
  }, [clinicId])

  const scopeText = clinic ? clinic.name : 'All clinics'

  return (
    <div className="space-y-8 pb-4">
      <Card className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[24px] font-light tracking-[-0.02em] sm:text-[28px]">
              Chart component library
            </h1>
            <Pill tone="outline">Hidden page</Pill>
          </div>
          <p className="mt-1.5 max-w-[620px] text-[13px] leading-relaxed text-muted">
            Every chart the dashboards will use, drawn from the same seeded data. The filter bar
            below is live: change the clinic or period and every number on this page recalculates.
          </p>
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          <Info size={14} strokeWidth={1.5} aria-hidden="true" />
          Sample data · December 2026
        </p>
      </Card>

      <div className="space-y-4">
        <FilterBar />
        <Section title="Key numbers" note={`${scopeText} · ${range.label}`}>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Collected"
              value={formatInr(summary.collections)}
              change={summary.changes?.collections}
              compareText="vs previous period"
              spark={collectionsSpark}
            />
            <KpiTile
              label="Appointments"
              value={summary.appointments.toLocaleString('en-IN')}
              change={summary.changes?.appointments}
              spark={appointmentsSpark}
            />
            <KpiTile
              label="New patients"
              value={summary.newPatients.toLocaleString('en-IN')}
              change={summary.changes?.newPatients}
              spark={patientsSpark}
              sparkColor="#2E9E77"
            />
            <KpiTile
              label="No-show rate"
              value={`${summary.noShowRate.toFixed(1)}%`}
              change={summary.changes?.noShowRate}
              goodWhen="down"
              spark={[]}
            />
          </div>
        </Section>
      </div>

      <Section title="Over time" note="TrendChart · area with optional dashed comparison">
        <div className="grid gap-6 xl:grid-cols-5">
          <ChartCard
            className="xl:col-span-3"
            title="Collections"
            subtitle={`${scopeText} · ${trend.label}`}
            action={
              <Segmented
                label="Chart range"
                options={SPAN_OPTIONS}
                value={span}
                onChange={setSpan}
              />
            }
            footer={
              <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-[#0B7A55]" />
                  This period
                </span>
                {trend.comparison ? (
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded-full border-t border-dashed border-[#B9B9C1]" />
                    Previous period
                  </span>
                ) : null}
                <span className="ml-auto">Peak {formatInr(Math.max(0, ...trend.data.map((d) => d.value)))}</span>
              </div>
            }
          >
            <TrendChart
              data={trend.data}
              comparison={trend.comparison}
              height={236}
              valueLabel="Collected"
            />
          </ChartCard>

          <ChartCard
            className="xl:col-span-2"
            title="Payment modes"
            subtitle={`${scopeText} · ${range.label}`}
            empty={modes.length === 0}
            emptyText="No payments in this period"
          >
            <div className="pt-2">
              <DonutChart
                data={modes}
                total={summary.collections}
                centerLabel="Collected"
                height={172}
              />
            </div>
          </ChartCard>
        </div>
      </Section>

      <Section title="Breakdowns" note="BarChart (vertical, horizontal, stacked) and Heatmap">
        <div className="grid gap-6 xl:grid-cols-3">
          <ChartCard
            title="Collections by clinic"
            subtitle={clinicId === 'all' ? `${range.label} · all clinics` : 'Choose All clinics to compare'}
            empty={clinics.length === 0}
            emptyText="No clinic comparison for a single clinic"
          >
            <BarChart
              data={clinics.map((c) => ({ label: c.name, value: c.value }))}
              bars={[{ key: 'value', label: 'Collected' }]}
              height={236}
              valueLabel="Collected"
            />
          </ChartCard>

          <ChartCard
            className="xl:col-span-2"
            title="Appointments by status"
            subtitle={`${scopeText} · ${range.label} · stacked`}
            empty={statusRows.length === 0}
            emptyText="No appointments in this period"
          >
            <BarChart
              data={statusRows}
              bars={statusBars}
              stacked
              height={236}
              valueFormat={(v) => `${v}`}
              tickFormat={(v) => `${v}`}
              valueLabel="Bookings"
            />
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {statusKeys.map((name) => (
                <span key={name} className="flex items-center gap-1.5 text-[11.5px] text-muted">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ background: STATUS_COLORS[name] }}
                  />
                  {name}
                </span>
              ))}
            </div>
          </ChartCard>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <ChartCard
            className="xl:col-span-2"
            title="When appointments happen"
            subtitle={`${scopeText} · ${range.label} · day of week × hour`}
            empty={heat.total === 0}
            emptyText="No appointments in this period"
          >
            <div className="pt-1">
              <Heatmap {...heat} />
            </div>
          </ChartCard>

          <ChartCard
            title="Therapist load"
            subtitle={`${scopeText} · ${range.label} · top 5`}
            empty={therapists.length === 0}
            emptyText="No sessions in this period"
          >
            <BarChart
              data={therapists.map((t) => ({ label: t.name, value: t.value }))}
              bars={[{ key: 'value', label: 'Sessions', color: '#2E9E77' }]}
              horizontal
              height={236}
              valueFormat={(v) => `${v}`}
              tickFormat={(v) => `${v}`}
              valueLabel="Sessions"
            />
          </ChartCard>
        </div>

        <div className="mt-6">
          <ChartCard
            title="Average pain score"
            subtitle={`${scopeText} · ${range.label} · 0 = no pain, 10 = worst`}
            empty={pain.length < 2}
            emptyText="No sessions in this period"
          >
            <TrendChart
              data={pain}
              height={200}
              valueFormat={(v) => v.toFixed(1)}
              tickFormat={(v) => `${v}`}
              valueLabel="Pain score"
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="Progress" note="ProgressRing and ProgressBar for plan completion and targets">
        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Treatment plans</h2>
                <p className="mt-1 text-[12.5px] text-muted">
                  {scopeText} · {summary.doneInPlans} of {summary.prescribed} sessions delivered
                </p>
              </div>
              <Pill tone={summary.planCompletion > 70 ? 'green' : 'amber'}>
                {summary.planCompletion > 70 ? 'On track' : 'Behind plan'}
              </Pill>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-8">
              <ProgressRing value={summary.planCompletion} />
              <div className="min-w-[180px] flex-1 space-y-4">
                <ProgressBar
                  label="Sessions in plans"
                  value={summary.doneInPlans}
                  target={Math.max(1, summary.prescribed)}
                  caption={`${summary.planCompletion.toFixed(0)}% of prescribed sessions delivered`}
                />
                <ProgressBar
                  label="New patient target"
                  value={summary.newPatients}
                  target={Math.max(20, summary.newPatients + 6)}
                  caption="Registrations this period"
                  color="#2E9E77"
                />
              </div>
            </div>
          </Card>

          <ChartCard title="Targets against actuals" subtitle="Two simple bars, same data" empty={false}>
            <div className="space-y-6 pt-2">
              <ProgressBar
                label="Session target"
                value={summary.sessions}
                target={Math.max(60, summary.sessions + 18)}
                caption={`Average ${(summary.sessions / Math.max(1, range.length)).toFixed(1)} sessions a day`}
              />
              <ProgressBar
                label="Average ticket"
                value={Math.round(summary.avgTicket)}
                target={1200}
                caption={`Across ${summary.appointments} appointments`}
              />
              <div className="flex items-center gap-2 text-[12px] text-muted">
                <Target size={14} strokeWidth={1.5} aria-hidden="true" />
                Targets are placeholders until clinic targets are set.
              </div>
            </div>
          </ChartCard>
        </div>
      </Section>

      <Section title="Schedule" note="MiniTimeline · today, with a Now marker">
        <ChartCard
          title="Today at a glance"
          subtitle={`${scopeText} · 11 Dec 2026 · ${timeline.items.length} appointments shown`}
          empty={timeline.items.length === 0}
          emptyText="No appointments today"
          footer={
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
              {['Completed', 'Checked in', 'Booked', 'No-show'].map((s) => (
                <span key={s} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ background: STATUS_COLORS[s] }}
                  />
                  {s}
                </span>
              ))}
              <span className="ml-auto flex items-center gap-1.5">
                <CalendarClock size={13} strokeWidth={1.5} aria-hidden="true" />
                Live view
              </span>
            </div>
          }
        >
          <MiniTimeline items={timeline.items} now={timeline.now} start={8} end={21} />
        </ChartCard>
      </Section>

      <Section title="Hero metrics" note="Two per dashboard · Doto only for these numbers">
        <div className="grid gap-6 md:grid-cols-2">
          <HeroMetric
            tone="green"
            label="Collected in this period"
            value={formatInr(summary.collections)}
            pill="On track"
            note={`${scopeText} · ${range.label}`}
            spark={collectionsSpark}
          />
          <HeroMetric
            tone="orange"
            label="Outstanding dues"
            value={formatInr(outstanding.amount)}
            pill="Needs attention"
            note={`${outstanding.patients} patients with a balance`}
          />
        </div>
      </Section>

      <Section title="States" note="Every chart has a loading skeleton and an empty state">
        <div className="grid gap-6 md:grid-cols-2">
          <ChartCard title="Loading skeleton" subtitle="Shown while the period changes" loading>
            {null}
          </ChartCard>
          <ChartCard
            title="Empty state"
            subtitle="When a filter returns nothing"
            empty
            emptyText="No sessions in this period"
          >
            {null}
          </ChartCard>
        </div>
      </Section>

      <p className="px-1 text-[12px] text-muted">
        This page sits at <code className="rounded bg-white/70 px-1.5 py-0.5">/#/components</code> and
        is not linked from the menu.
      </p>
    </div>
  )
}

export default function ComponentLibrary() {
  return <LibraryBody />
}
