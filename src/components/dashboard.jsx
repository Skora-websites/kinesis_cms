import { ChevronRight, Info } from 'lucide-react'
import { Card, Pill } from './ui'
import { Sparkline } from './charts'
import { formatInr } from '../lib/engine'

/* --------------------------------------------------------------------------
   Shared dashboard furniture. The manager and owner screens use the same
   summary strip, attention card and utilisation rows so the language stays
   consistent across both roles.
   -------------------------------------------------------------------------- */

export function SummaryStrip({ children, pill = 'Live', updated = '' }) {
  return (
    <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[14px] leading-relaxed">
        <span className="mr-1 inline-block h-2 w-2 shrink-0 rounded-full bg-[#0B7A55]" aria-hidden="true" />
        {children}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Pill tone="green" dot>
          {pill}
        </Pill>
        {updated ? <span className="text-[12px] text-muted">Updated {updated}</span> : null}
      </div>
    </Card>
  )
}

export function AttentionCard({ count, children, footer }) {
  return (
    <Card className="flex min-w-0 flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Needs attention</h2>
          <p className="mt-1 text-[12.5px] text-muted">The few things worth a look today.</p>
        </div>
        <Pill tone="amber">{count}</Pill>
      </div>

      <div className="mt-4 flex-1 space-y-5">{children}</div>
      {footer ? <div className="mt-5 border-t border-line pt-3">{footer}</div> : null}
    </Card>
  )
}

export function AttentionGroup({ icon: Icon, title, children, empty }) {
  return (
    <section>
      <div className="flex items-center gap-2 text-[12px] font-medium text-muted">
        <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
        {title}
      </div>
      {children ?? (
        <p className="mt-2 rounded-[13px] border border-line bg-white px-3.5 py-2.5 text-[12.5px] text-muted">
          {empty}
        </p>
      )}
    </section>
  )
}

export function AttentionRow({ title, meta, value, onClick, tone = 'default' }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{title}</span>
        {meta ? <span className="mt-0.5 block truncate text-[11.5px] text-muted">{meta}</span> : null}
      </span>
      {value ? (
        <span
          className={[
            'shrink-0 whitespace-nowrap text-right text-[12.5px] tabular-nums',
            tone === 'danger' ? 'font-medium text-[#9A2B2B]' : 'font-medium',
          ].join(' ')}
        >
          {value}
        </span>
      ) : null}
      {onClick ? (
        <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-[#A0A0A6]" />
      ) : null}
    </>
  )

  if (!onClick) {
    return (
      <div className="mt-2 flex items-center gap-3 rounded-[13px] border border-line bg-white px-3.5 py-2.5">
        {body}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 flex w-full items-center gap-3 rounded-[13px] border border-line bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#D9D9DE] hover:bg-[#FCFCFD]"
    >
      {body}
    </button>
  )
}

export function UtilisationList({ rows = [], limit = 6, showClinic = false }) {
  return (
    <ul className="space-y-3.5">
      {rows.slice(0, limit).map((row) => {
        const low = row.utilisation < 50
        return (
          <li key={`${row.clinicId}-${row.name}`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-[13px] font-medium">
                {row.name}
                {showClinic ? (
                  <span className="ml-1.5 font-normal text-muted">· {row.clinic}</span>
                ) : null}
              </p>
              <p className="shrink-0 whitespace-nowrap text-[12.5px] tabular-nums text-muted">
                <span className={low ? 'font-semibold text-[#9A2B2B]' : 'font-semibold text-ink'}>
                  {row.utilisation}%
                </span>
                <span> · {row.sessions ? `${row.sessions} sessions` : `${row.completed} completed`}</span>
              </p>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EDEDF0]">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.max(3, row.utilisation)}%`,
                  background: low ? '#C8552B' : '#0B7A55',
                }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function ClinicComparison({ rows, selected, onSelect, trendLabel = 'Period trend' }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-2 px-5 pb-4 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Clinic comparison</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Same period, one row per clinic. Click a clinic to filter the whole dashboard.
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <Info size={13} strokeWidth={1.5} aria-hidden="true" />
          Outstanding is all-time
        </span>
      </div>

      <div className="w-full overflow-x-auto scroll-thin">
        <div className="min-w-[780px] px-2 pb-2 sm:px-4">
          <div className="grid grid-cols-[minmax(210px,1.4fr)_repeat(4,minmax(76px,0.65fr))_minmax(100px,0.8fr)_28px] items-center gap-3 border-b border-line px-3 py-2.5 text-[11.5px] font-medium text-muted">
            <span>Clinic</span>
            <span className="text-right">Visits</span>
            <span className="text-right">Sessions</span>
            <span className="text-right">Revenue</span>
            <span className="text-right">Outstanding</span>
            <span className="text-right">{trendLabel}</span>
            <span aria-hidden="true" />
          </div>

          {rows.map((row) => {
            const active = selected === row.id
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelect(active ? 'all' : row.id)}
                aria-pressed={active}
                className={[
                  'grid w-full grid-cols-[minmax(210px,1.4fr)_repeat(4,minmax(76px,0.65fr))_minmax(100px,0.8fr)_28px] items-center gap-3 rounded-[14px] px-3 py-3.5 text-left transition-colors',
                  active ? 'bg-[#F2FAF6]' : 'hover:bg-white/60',
                ].join(' ')}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F1F1F4] text-[11px] font-semibold text-[#5C5C64]">
                    {row.code}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{row.name}</span>
                    <span className="block text-[11.5px] text-muted">
                      {active ? 'Filtering the dashboard' : `${row.patients} patients with dues`}
                    </span>
                  </span>
                </span>
                <span className="text-right text-[13px] tabular-nums">{row.visits}</span>
                <span className="text-right text-[13px] tabular-nums">{row.sessions}</span>
                <span className="text-right text-[13px] font-medium tabular-nums">
                  {formatInr(row.revenue)}
                </span>
                <span className="text-right text-[13px] tabular-nums">{formatInr(row.outstanding)}</span>
                <span className="flex justify-end">
                  <Sparkline
                    values={row.spark}
                    height={26}
                    color={active ? '#0B7A55' : '#8A8A90'}
                    className="max-w-[112px]"
                  />
                </span>
                <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" className="text-[#A0A0A6]" />
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

export function Legend({ items = [], className = '' }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-muted ${className}`}>
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={item.dashed ? 'h-0.5 w-4 rounded-full border-t border-dashed' : 'h-0.5 w-4 rounded-full'}
            style={
              item.dashed
                ? { borderColor: item.color }
                : { background: item.color }
            }
          />
          {item.label}
        </span>
      ))}
    </div>
  )
}
