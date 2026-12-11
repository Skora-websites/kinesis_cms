import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, CalendarDays, TrendingUp, UserRound, Wallet } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { useDashboardFilters } from '../lib/filters'
import { usePatientUI } from '../lib/patientUI'
import { clinics } from '../lib/data'
import { buildBillingLedger } from '../lib/billing'
import {
  CLINIC_COLORS,
  COLLECTION_COLOR,
  DANGER_COLOR,
  OUTSTANDING_COLOR,
  bucketForRange,
  clinicComparison,
  clinicNoShowWatch,
  collectionsOutstandingByClinic,
  dashboardMetrics,
  formatDeltaPill,
  metricSpark,
  monthlyRevenue,
  practitionerUtilisation,
  revenueByClinic,
  topTreatmentTypes,
  updatedTime,
  visitsByClinicSeries,
} from '../lib/dashboard'
import { formatInr } from '../lib/engine'
import {
  BarChart,
  ChartCard,
  KpiTile,
  SeriesChart,
} from '../components/charts'
import { Button, Card, HeroMetric, Pill } from '../components/ui'
import {
  AttentionCard,
  AttentionGroup,
  AttentionRow,
  ClinicComparison,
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

const OUTSTANDING_ALERT = 130000

export default function OwnerDashboard() {
  const navigate = useNavigate()
  const { diary, extraPayments, paymentReversals, overrides } = useApp()
  const { sessions: extraSessions } = useClinical()
  const { patients } = usePatientUI()
  const { clinicId, clinic, period, range, setClinicId } = useDashboardFilters()

  const bucket = bucketForRange(range)
  const reversals = paymentReversals
  const clinicCount = clinicId === 'all' ? clinics.length : 1
  const lineClinics = clinicId === 'all' ? clinics : clinics.filter((row) => row.id === clinicId)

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
  const clinicRows = useMemo(
    () =>
      clinicComparison({
        from: range.from,
        to: range.to,
        bucket,
        extraPayments,
        reversals,
        overrides,
        appointments: diary,
        extraSessions,
      }),
    [range, bucket, extraPayments, reversals, overrides, diary, extraSessions]
  )
  const monthly = useMemo(
    () => monthlyRevenue({ clinicId, overrides, appointments: diary }),
    [clinicId, overrides, diary]
  )
  const byClinic = useMemo(
    () => revenueByClinic({ from: range.from, to: range.to, clinicId, overrides, appointments: diary }),
    [range, clinicId, overrides, diary]
  )
  const visitsLines = useMemo(
    () =>
      visitsByClinicSeries({
        from: range.from,
        to: range.to,
        bucket,
        clinicId,
        appointments: diary,
      }),
    [range, bucket, clinicId, diary]
  )
  const treatmentTypes = useMemo(
    () => topTreatmentTypes({ clinicId, from: range.from, to: range.to, appointments: diary }),
    [clinicId, range, diary]
  )
  const groupedClinics = useMemo(
    () =>
      collectionsOutstandingByClinic({
        from: range.from,
        to: range.to,
        extraPayments,
        reversals,
        overrides,
        appointments: diary,
        clinicId,
      }),
    [range, extraPayments, reversals, overrides, diary, clinicId]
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
  const clinicWatch = useMemo(
    () =>
      clinicNoShowWatch({
        clinicId,
        from: range.from,
        to: range.to,
        prevFrom: range.prevFrom,
        prevTo: range.prevTo,
        appointments: diary,
      }),
    [clinicId, range, diary]
  )
  const sparks = useMemo(
    () => ({
      revenue: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'revenue',
        overrides,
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
      visits: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'visits',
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
      newPatients: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'newPatients',
        patients,
      }),
      noShowRate: metricSpark({
        clinicId,
        from: range.from,
        to: range.to,
        bucket,
        metric: 'noShowRate',
        appointments: diary,
      }),
    }),
    [clinicId, range, bucket, extraPayments, reversals, diary, extraSessions, patients]
  )

  const current = metrics.current
  const noun = PERIOD_NOUN[period] ?? 'in this range'
  const scopeText = clinic ? clinic.name : 'All clinics'
  const revChange = metrics.changes.revenue
  const revenuePct = revChange.value.toFixed(0)
  const collectedShare = current.revenue ? (current.collections / current.revenue) * 100 : 0
  const trendLabel = range.length === 1 ? 'Today trend' : `${range.length}-day trend`

  const monthlyTotal = monthly.reduce((sum, row) => sum + row.revenue, 0)
  const previousTotal = monthly.reduce((sum, row) => sum + row.previous, 0)

  const clinicsAbove = clinicRows.filter((row) => row.outstanding >= OUTSTANDING_ALERT)
  const risingClinics = clinicWatch.filter((row) => row.delta > 0.4)
  const noShowRows = (risingClinics.length ? risingClinics : clinicWatch).slice(0, 2)
  const lowUtilisation = utilisation.filter((row) => row.utilisation < 50).slice(0, 3)
  const attentionCount = clinicsAbove.length + noShowRows.length + lowUtilisation.length

  const lineSeries = lineClinics.map((row) => ({
    key: row.id,
    label: row.short,
    color: CLINIC_COLORS[row.id],
  }))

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
        <span className="font-semibold tabular-nums">{current.visits}</span> visits and{' '}
        <span className="font-semibold tabular-nums">{current.sessions}</span> sessions across{' '}
        {clinicCount === 1 ? scopeText : `${clinicCount} clinics`}.{' '}
        <span className="font-semibold tabular-nums">{ledger.patients.length}</span> patients owe{' '}
        <span className="font-semibold tabular-nums">{formatInr(ledger.total)}</span>.
      </SummaryStrip>

      <section aria-label="Key numbers" className="grid gap-6 md:grid-cols-2">
        <HeroMetric
          tone="green"
          label="Revenue this period"
          value={formatInr(current.revenue)}
          pill={formatDeltaPill(metrics.changes.revenue)}
          note={`${formatInr(current.collections)} collected · ${collectedShare.toFixed(0)}% of billed · ${scopeText}`}
          spark={sparks.revenue}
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
          label="Collections"
          value={formatInr(current.collections)}
          change={metrics.changes.collections}
          spark={sparks.collections}
        />
        <KpiTile
          label="Patient visits"
          value={current.visits.toLocaleString('en-IN')}
          change={metrics.changes.visits}
          spark={sparks.visits}
        />
        <KpiTile
          label="Physio sessions"
          value={current.sessions.toLocaleString('en-IN')}
          change={metrics.changes.sessions}
          spark={sparks.sessions}
          sparkColor="#2E9E77"
        />
        <KpiTile
          label="New patients"
          value={current.newPatients.toLocaleString('en-IN')}
          change={metrics.changes.newPatients}
          spark={sparks.newPatients}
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

      <ClinicComparison
        rows={clinicRows}
        selected={clinicId}
        onSelect={setClinicId}
        trendLabel={trendLabel}
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-8"
          title="Revenue over 12 months"
          subtitle={`${scopeText} · monthly billed revenue · previous year for comparison · December is month-to-date`}
          empty={monthlyTotal === 0}
          emptyText="No revenue recorded"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Legend
                items={[
                  { label: '2026', color: COLLECTION_COLOR },
                  { label: '2025', color: '#B9B9C1', dashed: true },
                ]}
              />
              <span className="text-[11.5px] text-muted">
                {formatInr(monthlyTotal)} this year · {formatInr(previousTotal)} last year
              </span>
            </div>
          }
        >
          <SeriesChart
            data={monthly}
            series={[
              { key: 'revenue', label: '2026', color: COLLECTION_COLOR },
              { key: 'previous', label: '2025', color: '#B9B9C1', dashed: true },
            ]}
            height={252}
          />
        </ChartCard>

        <AttentionCard
          count={attentionCount}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] text-muted">Outstanding alert above {formatInr(OUTSTANDING_ALERT)}.</span>
              <Button size="sm" onClick={() => navigate('/reports')}>
                Open reports
              </Button>
            </div>
          }
        >
          <AttentionGroup
            icon={Building2}
            title="Clinics above the outstanding alert"
            empty="No clinic is above the alert."
          >
            {clinicsAbove.length
              ? clinicsAbove.map((row) => (
                  <AttentionRow
                    key={row.id}
                    title={row.name}
                    meta={`${row.patients} patients · ${formatInr(row.collections)} collected`}
                    value={formatInr(row.outstanding)}
                    onClick={() => setClinicId(row.id)}
                  />
                ))
              : null}
          </AttentionGroup>

          <AttentionGroup
            icon={TrendingUp}
            title={risingClinics.length ? 'Rising no-shows' : 'No-show watch'}
            empty="No clinic is trending worse."
          >
            {noShowRows.length
              ? noShowRows.map((row) => (
                  <AttentionRow
                    key={row.id}
                    title={row.name}
                    meta={`${row.noShow} no-shows · was ${row.previousRate.toFixed(1)}%`}
                    value={`${row.rate.toFixed(1)}% ${row.delta > 0 ? '▲' : '▼'} ${Math.abs(row.delta).toFixed(1)}`}
                    tone={row.delta > 0 ? 'danger' : 'default'}
                    onClick={() => setClinicId(row.id)}
                  />
                ))
              : null}
          </AttentionGroup>

          <AttentionGroup
            icon={UserRound}
            title="Practitioners below 50%"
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
        </AttentionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-6"
          title="Revenue by clinic"
          subtitle={`${range.label} · billed revenue`}
          empty={byClinic.every((row) => row.value === 0)}
          emptyText="No revenue in this period"
        >
          <BarChart
            data={byClinic}
            bars={[{ key: 'value', label: 'Revenue', color: COLLECTION_COLOR }]}
            horizontal
            height={232}
            valueLabel="Revenue"
            barSize={22}
          />
        </ChartCard>

        <ChartCard
          className="xl:col-span-6"
          title="Visits by clinic over time"
          subtitle={`${range.label} · completed visits · one line per clinic`}
          empty={visitsLines.every((row) => lineClinics.every((clinic) => !row[clinic.id]))}
          emptyText="No completed visits in this period"
          footer={<Legend items={lineSeries.map((row) => ({ label: row.label, color: row.color }))} />}
        >
          <SeriesChart
            data={visitsLines}
            series={lineSeries}
            height={232}
            valueFormat={(value) => `${value}`}
            tickFormat={(value) => `${value}`}
            directLabels
          />
        </ChartCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-5"
          title="Top treatment types"
          subtitle={`${scopeText} · ${range.label} · appointments`}
          empty={treatmentTypes.length === 0}
          emptyText="No appointments in this period"
        >
          <BarChart
            data={treatmentTypes}
            bars={[{ key: 'value', label: 'Appointments', color: '#2A5BB5' }]}
            horizontal
            height={228}
            valueFormat={(value) => `${value}`}
            tickFormat={(value) => `${value}`}
            valueLabel="Appointments"
            barSize={20}
          />
        </ChartCard>

        <ChartCard
          className="xl:col-span-7"
          title="Collections vs outstanding by clinic"
          subtitle={`${range.label} · collected in period against all open charges`}
          empty={groupedClinics.every((row) => !row.collections && !row.outstanding)}
          emptyText="No clinic activity in this period"
          footer={
            <Legend
              items={[
                { label: 'Collections', color: COLLECTION_COLOR },
                { label: 'Outstanding', color: OUTSTANDING_COLOR },
              ]}
            />
          }
        >
          <BarChart
            data={groupedClinics}
            bars={[
              { key: 'collections', label: 'Collections', color: COLLECTION_COLOR },
              { key: 'outstanding', label: 'Outstanding', color: OUTSTANDING_COLOR },
            ]}
            height={228}
            valueLabel="Amount"
          />
        </ChartCard>
      </div>

      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 text-[12.5px] text-muted">
          <Wallet size={14} strokeWidth={1.5} aria-hidden="true" />
          Click any clinic row above to filter every chart to that clinic.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" leftIcon={CalendarDays} onClick={() => navigate('/reports')}>
            Open reports
          </Button>
          {clinicId !== 'all' ? (
            <Button size="sm" variant="quiet" onClick={() => setClinicId('all')}>
              Show all clinics
            </Button>
          ) : (
            <Pill tone="grey">{clinicCount} clinics · consolidated</Pill>
          )}
        </div>
      </Card>
    </div>
  )
}
