import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Clock3, TrendingUp, UserRound, Wallet } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { useDashboardFilters } from '../lib/filters'
import { usePatientUI } from '../lib/patientUI'
import { buildBillingLedger } from '../lib/billing'
import {
  COLLECTION_COLOR,
  DANGER_COLOR,
  OUTSTANDING_COLOR,
  REVENUE_COLOR,
  bucketForRange,
  dashboardMetrics,
  duesAgeData,
  formatDeltaPill,
  metricSpark,
  newVsReturning,
  practitionerNoShowWatch,
  practitionerUtilisation,
  revenueCollectionsSeries,
  updatedTime,
  visitsSeries,
  outcomesSeries,
} from '../lib/dashboard'
import { heatmapData } from '../lib/analytics'
import { formatInr } from '../lib/engine'
import {
  BarChart,
  ChartCard,
  DonutChart,
  Heatmap,
  KpiTile,
  SeriesChart,
  STATUS_COLORS,
} from '../components/charts'
import { Button, Card, HeroMetric, Pill } from '../components/ui'
import {
  AttentionCard,
  AttentionGroup,
  AttentionRow,
  Legend,
  SummaryStrip,
  UtilisationList,
} from '../components/dashboard'
import FilterBar from '../components/FilterBar'

const PERIOD_NOUN = {
  today: 'today',
  week: 'this week',
  month: 'this month',
  quarter: 'this quarter',
}

export default function ManagerDashboard() {
  const navigate = useNavigate()
  const { diary, extraPayments, paymentReversals, overrides } = useApp()
  const { sessions: extraSessions } = useClinical()
  const { patients } = usePatientUI()
  const { clinicId, clinic, period, range } = useDashboardFilters()

  const bucket = bucketForRange(range)
  const reversals = paymentReversals

  const metrics = useMemo(
    () =>
      dashboardMetrics({
        clinicId,
        range,
        extraPayments,
        reversals,
        overrides,
        appointments: diary,
        extraSessions,
        patients,
      }),
    [clinicId, range, extraPayments, reversals, overrides, diary, extraSessions, patients]
  )
  const ledger = useMemo(
    () => buildBillingLedger({ clinicId, extraPayments, reversals, overrides }),
    [clinicId, extraPayments, reversals, overrides]
  )
  const trend = useMemo(
    () =>
      revenueCollectionsSeries({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        extraPayments,
        reversals,
        overrides,
        appointments: diary,
      }),
    [clinicId, range, bucket, extraPayments, reversals, overrides, diary]
  )
  const visits = useMemo(
    () => visitsSeries({ clinicId, from: range.from, to: range.to, bucket, appointments: diary }),
    [clinicId, range, bucket, diary]
  )
  const outcomes = useMemo(
    () => outcomesSeries({ clinicId, from: range.from, to: range.to, bucket, appointments: diary }),
    [clinicId, range, bucket, diary]
  )
  const heat = useMemo(
    () =>
      heatmapData({
        appointments: diary.filter(
          (row) =>
            (clinicId === 'all' || row.clinicId === clinicId) &&
            row.date >= range.from &&
            row.date <= range.to
        ),
      }),
    [diary, clinicId, range]
  )
  const utilisation = useMemo(
    () =>
      practitionerUtilisation({
        clinicId,
        from: range.from,
        to: range.to,
        appointments: diary,
        extraSessions,
      }),
    [clinicId, range, diary, extraSessions]
  )
  const watch = useMemo(
    () =>
      practitionerNoShowWatch({
        clinicId,
        from: range.from,
        to: range.to,
        prevFrom: range.prevFrom,
        prevTo: range.prevTo,
        appointments: diary,
      }),
    [clinicId, range, diary]
  )
  const split = useMemo(
    () =>
      newVsReturning({
        clinicId,
        from: range.from,
        to: range.to,
        appointments: diary,
        patients,
      }),
    [clinicId, range, diary, patients]
  )
  const dues = useMemo(() => duesAgeData(ledger), [ledger])

  const sparks = useMemo(
    () => ({
      visits: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'visits',
        appointments: diary,
      }),
      newPatients: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'newPatients',
        patients,
      }),
      consultations: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'consultations',
        appointments: diary,
      }),
      sessions: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'sessions',
        extraSessions,
      }),
      noShowRate: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'noShowRate',
        appointments: diary,
      }),
      collections: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'collections',
        extraPayments,
        reversals,
      }),
    }),
    [clinicId, range, bucket, extraPayments, reversals, diary, extraSessions, patients]
  )

  const current = metrics.current
  const previous = metrics.previous
  const noun = PERIOD_NOUN[period] ?? 'in this range'
  const scopeText = clinic ? clinic.name : 'All clinics'
  const revChange = metrics.changes.revenue
  const revenuePct = revChange.value.toFixed(0)
  const visitsTitle =
    bucket === 'hour' ? 'Visits per hour' : bucket === 'week' ? 'Visits per week' : 'Visits per day'

  const highOutstanding = ledger.patients.slice(0, 3)
  const lowUtilisation = utilisation.filter((row) => row.utilisation < 50).slice(0, 3)
  const noShowRows = watch.slice(0, 2)
  const attentionCount = highOutstanding.length + lowUtilisation.length + noShowRows.length

  const collect = (patientId) => navigate(`/patients/${patientId}`)

  return (
    <div className="space-y-6">
      <FilterBar />

      <SummaryStrip updated={updatedTime()}>
        {revChange.direction === 'flat' ? (
          <>Revenue {noun} is in line with the previous period. </>
        ) : (
          <>
            Revenue {noun} is{' '}
            <span className="font-semibold tabular-nums">{revenuePct}%</span>{' '}
            {revChange.direction === 'down' ? 'below' : 'above'} the previous period.{' '}
          </>
        )}
        <span className="font-semibold tabular-nums">{current.noShow}</span>{' '}
        {current.noShow === 1 ? 'no-show' : 'no-shows'} {noun}, a{' '}
        <span className="font-semibold tabular-nums">{current.noShowRate.toFixed(1)}%</span> rate
        {previous.attended ? ` (was ${previous.noShowRate.toFixed(1)}%)` : ''}.{' '}
        <span className="font-semibold tabular-nums">{ledger.patients.length}</span> patients still
        owe <span className="font-semibold tabular-nums">{formatInr(ledger.total)}</span>.
      </SummaryStrip>

      <section aria-label="Key numbers" className="grid gap-6 md:grid-cols-2">
        <HeroMetric
          tone="green"
          label="Collections this period"
          value={formatInr(current.collections)}
          pill={formatDeltaPill(metrics.changes.collections)}
          note={`${scopeText} · ${range.label} · ${current.payments} payments`}
          spark={sparks.collections}
        />
        <HeroMetric
          tone="orange"
          label="Outstanding"
          value={formatInr(ledger.total)}
          pill={`${ledger.patients.length} patients`}
          note={`${formatInr(Math.round(ledger.byAge['60+'] ?? 0))} is more than 60 days old · oldest ${ledger.oldestAge} days`}
        />
      </section>

      <section aria-label="Performance indicators" className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <KpiTile
          label="Patient visits"
          value={current.visits.toLocaleString('en-IN')}
          change={metrics.changes.visits}
          spark={sparks.visits}
        />
        <KpiTile
          label="New patients"
          value={current.newPatients.toLocaleString('en-IN')}
          change={metrics.changes.newPatients}
          spark={sparks.newPatients}
          sparkColor="#2E9E77"
        />
        <KpiTile
          label="Consultations"
          value={current.consultations.toLocaleString('en-IN')}
          change={metrics.changes.consultations}
          spark={sparks.consultations}
          sparkColor="#2A5BB5"
        />
        <KpiTile
          label="Physio sessions"
          value={current.sessions.toLocaleString('en-IN')}
          change={metrics.changes.sessions}
          spark={sparks.sessions}
          sparkColor="#2E9E77"
        />
        <KpiTile
          label="No-show rate"
          value={`${current.noShowRate.toFixed(1)}%`}
          change={metrics.changes.noShowRate}
          goodWhen="down"
          spark={sparks.noShowRate}
          sparkColor={DANGER_COLOR}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-8"
          title="Revenue vs collections"
          subtitle={`${scopeText} · ${range.label} · billed against money received`}
          empty={current.revenue === 0 && current.collections === 0}
          emptyText="No revenue in this period"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Legend
                items={[
                  { label: 'Revenue (billed)', color: REVENUE_COLOR },
                  { label: 'Collections (received)', color: COLLECTION_COLOR },
                ]}
              />
              <span className="text-[11.5px] text-muted">
                {formatInr(current.revenue)} billed · {formatInr(current.collections)} collected
              </span>
            </div>
          }
        >
          <SeriesChart
            data={trend}
            series={[
              { key: 'revenue', label: 'Revenue', color: REVENUE_COLOR },
              { key: 'collections', label: 'Collections', color: COLLECTION_COLOR },
            ]}
            height={246}
          />
        </ChartCard>

        <AttentionCard
          count={attentionCount}
          footer={
            <Button size="sm" onClick={() => navigate('/billing')}>
              Open billing
            </Button>
          }
        >
          <AttentionGroup
            icon={Wallet}
            title="High outstanding"
            empty="Every patient is up to date."
          >
            {highOutstanding.length
              ? highOutstanding.map((row) => (
                  <AttentionRow
                    key={row.id}
                    title={row.name}
                    meta={`${row.clinicName} · oldest ${row.oldestAge} days`}
                    value={formatInr(row.amount)}
                    onClick={() => collect(row.id)}
                  />
                ))
              : null}
          </AttentionGroup>

          <AttentionGroup
            icon={UserRound}
            title="Below 50% utilisation"
            empty="Every practitioner is above 50%."
          >
            {lowUtilisation.length
              ? lowUtilisation.map((row) => (
                  <AttentionRow
                    key={`${row.clinicId}-${row.name}`}
                    title={row.name}
                    meta={`${row.clinic} · ${row.sessions ? `${row.sessions} sessions` : `${row.completed} completed`}`}
                    value={`${row.utilisation}%`}
                    tone="danger"
                  />
                ))
              : null}
          </AttentionGroup>

          <AttentionGroup
            icon={TrendingUp}
            title="No-show watch"
            empty="No practitioner is trending worse."
          >
            {noShowRows.length
              ? noShowRows.map((row) => (
                  <AttentionRow
                    key={`${row.clinicId}-${row.name}`}
                    title={row.name}
                    meta={`${row.clinic} · ${row.noShow} ${row.noShow === 1 ? 'no-show' : 'no-shows'}`}
                    value={`${row.rate.toFixed(1)}% ${row.delta > 0 ? '▲' : '▼'} ${Math.abs(row.delta).toFixed(1)} pts`}
                    tone={row.delta > 0 ? 'danger' : 'default'}
                  />
                ))
              : null}
          </AttentionGroup>
        </AttentionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-7"
          title={visitsTitle}
          subtitle={`${scopeText} · ${range.label} · completed visits`}
          empty={current.visits === 0}
          emptyText="No completed visits in this period"
          footer={
            <p className="text-[11.5px] text-muted">
              {current.noShow} no-shows and {current.cancelled} cancellations sit outside this bar.
            </p>
          }
        >
          <BarChart
            data={visits}
            bars={[{ key: 'value', label: 'Visits', color: COLLECTION_COLOR }]}
            height={234}
            valueFormat={(value) => `${value}`}
            tickFormat={(value) => `${value}`}
            valueLabel="Visits"
            highlight={visits[visits.length - 1]?.label}
          />
        </ChartCard>

        <ChartCard
          className="xl:col-span-5"
          title="Appointment outcomes"
          subtitle={`${scopeText} · ${range.label}`}
          empty={current.appointments === 0}
          emptyText="No appointments in this period"
          footer={
            <Legend
              items={[
                { label: 'Completed', color: STATUS_COLORS.Completed },
                { label: 'No-show', color: STATUS_COLORS['No-show'] },
                { label: 'Cancelled', color: STATUS_COLORS.Cancelled },
              ]}
            />
          }
        >
          <BarChart
            data={outcomes}
            bars={[
              { key: 'completed', label: 'Completed', color: STATUS_COLORS.Completed },
              { key: 'noShow', label: 'No-show', color: STATUS_COLORS['No-show'] },
              { key: 'cancelled', label: 'Cancelled', color: STATUS_COLORS.Cancelled },
            ]}
            stacked
            height={234}
            valueFormat={(value) => `${value}`}
            tickFormat={(value) => `${value}`}
            valueLabel="Appointments"
          />
        </ChartCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-7"
          title="Practitioner utilisation"
          subtitle={`${scopeText} · ${range.label} · slots booked and sessions completed`}
          empty={utilisation.every((row) => row.booked === 0)}
          emptyText="No practitioner activity in this period"
          footer={
            <p className="text-[11.5px] text-muted">
              Capacity assumes 4 bookable slots a day. Red is below 50%.
            </p>
          }
        >
          <UtilisationList rows={utilisation} limit={6} />
        </ChartCard>

        <ChartCard
          className="xl:col-span-5"
          title="Booking load"
          subtitle={`${scopeText} · ${range.label} · day of week × hour`}
          empty={heat.total === 0}
          emptyText="No appointments in this period"
          footer={
            <p className="text-[11.5px] text-muted">
              {heat.total} appointments placed in {heat.days.length} days and {heat.hours.length} hours.
            </p>
          }
        >
          <div className="pt-1">
            <Heatmap {...heat} />
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-5"
          title="New vs returning patients"
          subtitle={`${scopeText} · ${range.label} · patients seen`}
          empty={split.total === 0}
          emptyText="No completed visits in this period"
        >
          <div className="pt-1">
            <DonutChart
              data={[
                { name: 'New patients', value: split.newPatients },
                { name: 'Returning', value: split.returning },
              ]}
              total={split.total}
              centerLabel="Patients"
              height={168}
              valueFormat={(value) => `${value}`}
              centerFormat={(value) => `${value}`}
            />
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-7"
          title="Dues by age"
          subtitle={`${scopeText} · all open charges · as of 11 Dec 2026`}
          empty={ledger.total === 0}
          emptyText="Nothing outstanding"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11.5px] text-muted">
                {ledger.patients.length} patients · oldest {ledger.oldestAge} days
              </span>
              <Button size="sm" variant="quiet" onClick={() => navigate('/billing')}>
                Open billing
              </Button>
            </div>
          }
        >
          <BarChart
            data={dues}
            bars={[{ key: 'value', label: 'Outstanding', color: OUTSTANDING_COLOR }]}
            height={218}
            valueLabel="Outstanding"
          />
        </ChartCard>
      </div>

      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 text-[12.5px] text-muted">
          <Clock3 size={14} strokeWidth={1.5} aria-hidden="true" />
          This dashboard follows the clinic and period filters above.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" leftIcon={CalendarDays} onClick={() => navigate('/reports')}>
            Open reports
          </Button>
          <Button size="sm" leftIcon={Wallet} onClick={() => navigate('/billing')}>
            Open billing
          </Button>
        </div>
      </Card>
    </div>
  )
}
