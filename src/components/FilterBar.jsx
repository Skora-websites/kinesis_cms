import { Building2, Lock } from 'lucide-react'
import { useDashboardFilters } from '../lib/filters'
import { NOW } from '../lib/engine'
import { Card, Input, Select, Tabs } from './ui'

export default function FilterBar({ className = '' }) {
  const {
    clinics,
    clinicId,
    setClinicId,
    locked,
    period,
    setPeriod,
    periods,
    setCustom,
    custom,
    range,
  } = useDashboardFilters()

  const time = NOW.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  return (
    <Card className={`p-3 sm:p-4 ${className}`}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#F1F1F4] text-[#5C5C64]">
              <Building2 size={17} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <label htmlFor="filter-clinic" className="sr-only">
              Clinic
            </label>
            <Select
              id="filter-clinic"
              value={clinicId}
              disabled={locked}
              onChange={(e) => setClinicId(e.target.value)}
              className="min-w-[190px] rounded-full bg-white disabled:opacity-100"
            >
              {locked ? null : <option value="all">All clinics</option>}
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            {locked ? (
              <span className="hidden items-center gap-1 rounded-full bg-[#F1F1F4] px-2.5 py-1 text-[11.5px] text-muted sm:flex">
                <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                Your clinic
              </span>
            ) : null}
          </div>

          {period === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="range-from" className="sr-only">
                From date
              </label>
              <Input
                id="range-from"
                type="date"
                value={custom.from}
                max={custom.to}
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
                className="w-[148px] rounded-full"
              />
              <span className="text-[12.5px] text-muted">to</span>
              <label htmlFor="range-to" className="sr-only">
                To date
              </label>
              <Input
                id="range-to"
                type="date"
                value={custom.to}
                min={custom.from}
                max="2026-12-11"
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
                className="w-[148px] rounded-full"
              />
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            label="Period"
            value={period}
            onChange={setPeriod}
            tabs={periods.map((p) => ({ value: p.id, label: p.label }))}
            className="w-full sm:w-auto"
          />
        </div>
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[11.5px] text-muted">
        <span>
          Showing <span className="text-ink">{range.label}</span>
        </span>
        <span className="text-[#C4C4CA]">·</span>
        <span>Data as of 11 Dec 2026, {time}</span>
        <span className="text-[#C4C4CA]">·</span>
        <span>All numbers are calculated from the sample data</span>
      </p>
    </Card>
  )
}
