import { useMemo, useState } from 'react'
import {
  Activity,
  CalendarDays,
  Download,
  IndianRupee,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { useDashboardFilters } from '../lib/filters'
import { usePatientUI } from '../lib/patientUI'
import { buildReport, REPORT_TYPES, reportDateLabel } from '../lib/reports'
import { formatInr } from '../lib/engine'
import { BarChart, ChartCard, SeriesChart } from '../components/charts'
import { Button, Card, Pill, StatusPill, Table } from '../components/ui'
import { Legend } from '../components/dashboard'
import FilterBar from '../components/FilterBar'

const ICONS = {
  visits: Users,
  consultations: Stethoscope,
  sessions: Activity,
  revenue: IndianRupee,
  outstanding: Wallet,
  appointments: CalendarDays,
}

export default function Reports() {
  const { diary, extraPayments, paymentReversals, overrides } = useApp()
  const { sessions: extraSessions } = useClinical()
  const { clinicId, clinic, period, range } = useDashboardFilters()
  const { notify, patients } = usePatientUI()
  const [selected, setSelected] = useState('visits')

  const report = useMemo(
    () =>
      buildReport(selected, {
        clinicId,
        from: range.from,
        to: range.to,
        range,
        extraPayments,
        reversals: paymentReversals,
        overrides,
        appointments: diary,
        extraSessions,
        patients,
      }),
    [selected, clinicId, range, extraPayments, paymentReversals, overrides, diary, extraSessions, patients]
  )

  const scopeText = clinic ? clinic.name : 'All clinics'
  const clinicLabel = clinic ? clinic.name : 'All clinics'
  const rangeTag = selected === 'outstanding' ? 'As of 11 Dec 2026' : range.label

  const columns = useMemo(
    () =>
      report.columns.map((column) => ({
        ...column,
        render: (row) => {
          const value = row[column.key]
          if (column.format === 'inr') {
            return <span className="tabular-nums">{formatInr(value)}</span>
          }
          if (column.format === 'number') {
            return <span className="tabular-nums">{Number(value ?? 0).toLocaleString('en-IN')}</span>
          }
          if (column.format === 'points') {
            return <span className="tabular-nums">{Number(value ?? 0).toFixed(1)} pts</span>
          }
          if (column.format === 'days') {
            return <span className="tabular-nums">{value} days</span>
          }
          if (column.format === 'date') {
            return <span className="whitespace-nowrap tabular-nums">{reportDateLabel(value)}</span>
          }
          if (column.format === 'status') {
            return <StatusPill status={value} />
          }
          return <span>{value}</span>
        },
      })),
    [report]
  )

  const exportCsv = () => {
    const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const rows = report.rows.map((row) =>
      report.columns
        .map((column) => {
          const value = row[column.key]
          if (column.format === 'date' && value instanceof Date) return escape(reportDateLabel(value))
          if (column.format === 'inr' || column.format === 'number') {
            return escape(Math.round(Number(value ?? 0)))
          }
          return escape(value)
        })
        .join(',')
    )
    const csv = [
      report.columns.map((column) => escape(column.header)).join(','),
      ...rows,
    ].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${report.id}-${range.from.getFullYear()}-${String(range.from.getMonth() + 1).padStart(2, '0')}-${String(range.from.getDate()).padStart(2, '0')}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    notify(`Exported ${report.rows.length} rows · ${report.title}`)
  }

  const chart = report.chart
  const legendItems =
    chart.kind === 'series'
      ? chart.series.map((row) => ({ label: row.label, color: row.color, dashed: row.dashed }))
      : chart.bars && chart.bars.length > 1
        ? chart.bars.map((row) => ({ label: row.label, color: row.color }))
        : []

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Reports</h2>
            <Pill tone="grey">{clinicLabel}</Pill>
          </div>
          <p className="mt-1 text-[12.5px] text-muted">
            Six ways into the same clinic data · {range.label} · every number is calculated
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11.5px] text-muted">
          <Download size={14} strokeWidth={1.5} aria-hidden="true" />
          Export gives you the table as a CSV
        </div>
      </Card>

      <FilterBar />

      <Card className="p-4 sm:p-5">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {REPORT_TYPES.map((type) => {
            const Icon = ICONS[type.id] ?? Activity
            const active = selected === type.id
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setSelected(type.id)}
                aria-pressed={active}
                className={[
                  'flex items-start gap-3 rounded-[16px] border px-3.5 py-3 text-left transition-colors',
                  active
                    ? 'border-[#0B7A55] bg-[#F2FAF6]'
                    : 'border-line bg-white hover:border-[#D9D9DE] hover:bg-[#FCFCFD]',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]',
                    active ? 'bg-[#0B7A55] text-white' : 'bg-[#F1F1F4] text-[#5C5C64]',
                  ].join(' ')}
                >
                  <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium">{type.label}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
                    {type.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      <ChartCard
        title={report.title}
        subtitle={`${scopeText} · ${rangeTag} · ${report.description}`}
        empty={report.rows.length === 0}
        emptyText="No rows match this report and period"
        action={
          <Button variant="primary" size="sm" leftIcon={Download} onClick={exportCsv}>
            Export
          </Button>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11.5px] text-muted">{report.summary}</span>
            {legendItems.length ? <Legend items={legendItems} /> : null}
          </div>
        }
      >
        <ReportChart chart={chart} />
      </ChartCard>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 px-5 pb-3 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Detail</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {report.rows.length.toLocaleString('en-IN')} rows · {rangeTag}
            </p>
          </div>
          <Pill tone="grey">
            {selected === 'outstanding'
              ? 'All open charges'
              : period === 'custom'
                ? 'Custom range'
                : range.label}
          </Pill>
        </div>
        <Table
          columns={columns}
          rows={report.rows}
          rowKey={(row, i) => row.id ?? row.label ?? i}
          className="max-h-[540px] overflow-y-auto scroll-thin"
          empty={
            <div className="px-2 py-10 text-center text-[13px] text-muted">
              No rows match this report and period.
            </div>
          }
        />
      </Card>
    </div>
  )
}

function ReportChart({ chart }) {
  if (chart.kind === 'series') {
    return <SeriesChart data={chart.data} series={chart.series} height={286} />
  }

  if (chart.kind === 'stacked') {
    return (
      <BarChart
        data={chart.data}
        bars={chart.bars}
        stacked
        height={286}
        valueFormat={(value) => `${value}`}
        tickFormat={(value) => `${value}`}
        valueLabel={chart.valueLabel}
      />
    )
  }

  const count = chart.valueFormat === 'count'
  return (
    <BarChart
      data={chart.data}
      bars={chart.bars}
      height={286}
      valueFormat={count ? (value) => `${value}` : undefined}
      tickFormat={count ? (value) => `${value}` : undefined}
      valueLabel={chart.valueLabel}
    />
  )
}
