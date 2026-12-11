import { useEffect, useId, useState } from 'react'
import {
  Area,
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Minus } from 'lucide-react'
import { formatCompactInr, formatInr } from '../lib/engine'
import { Card, StatusPill } from './ui'

export const CHART = {
  accent: '#0B7A55',
  accentMid: '#2E9E77',
  accentSoft: '#8FCBB4',
  accentFaint: '#D6EBE2',
  compare: '#B9B9C1',
  grid: 'rgba(15,15,20,0.055)',
  axis: '#6E6E73',
}

// Same hue, stepped by lightness so the series stay distinct in greyscale too.
export const DONUT_COLORS = [CHART.accent, CHART.accentMid, CHART.accentSoft, CHART.accentFaint]

export const STATUS_COLORS = {
  Completed: '#0B6150',
  'Checked in': '#2E9E77',
  Booked: '#2A5BB5',
  Waiting: '#A97219',
  'No-show': '#B23A3A',
  Cancelled: '#E4A9A9',
}

const cx = (...parts) => parts.filter(Boolean).join(' ')

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return reduced
}

const axisProps = {
  stroke: 'transparent',
  tick: { fill: CHART.axis, fontSize: 12 },
  tickLine: false,
  axisLine: false,
  tickMargin: 10,
}

/* ------------------------------------------------------------------ shared */

export function ChartSkeleton({ height = 200 }) {
  return (
    <div className="animate-pulse" aria-hidden="true" style={{ height }}>
      <div className="flex h-full items-end gap-2 px-1 pb-6">
        {[52, 74, 40, 88, 64, 96, 58, 82, 46, 70].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-[6px] bg-[#E9E9ED]"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <div className="h-2 w-2/3 rounded-full bg-[#EDEDF0]" />
    </div>
  )
}

function ChartEmptyIcon({ Icon }) {
  return (
    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#F1F1F4] text-[#8A8A90]">
      <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
    </span>
  )
}

function EmptyPlot({ text, height, Icon = BarChart3 }) {
  return (
    <div className="flex flex-col items-center justify-center text-center" style={{ minHeight: height }}>
      <ChartEmptyIcon Icon={Icon} />
      <p className="text-[13px] text-muted">{text}</p>
    </div>
  )
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  loading = false,
  empty = false,
  emptyText = 'No data in this period',
  emptyIcon,
  footer,
  className = '',
}) {
  return (
    <Card as="section" className={cx('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          {subtitle ? <p className="mt-1 text-[12.5px] text-muted">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <div className="mt-5 min-w-0 flex-1">
        {loading ? <ChartSkeleton /> : empty ? <EmptyPlot text={emptyText} height={200} Icon={emptyIcon} /> : children}
      </div>

      {footer ? <div className="mt-4 border-t border-line pt-3">{footer}</div> : null}
    </Card>
  )
}

export function Segmented({ options, value, onChange, label = 'Range' }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center gap-0.5 rounded-full bg-[#F1F1F4] p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cx(
              'rounded-full px-2.5 py-1.5 text-[12px] font-medium transition-colors',
              active ? 'bg-white text-ink shadow-[0_1px_2px_rgba(16,16,20,0.10)]' : 'text-muted hover:text-ink'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- tooltips */

function TooltipCard({ label, rows }) {
  return (
    <div className="rounded-[14px] border border-line bg-white px-3 py-2.5 shadow-[0_12px_32px_-16px_rgba(16,16,20,0.35)]">
      {label ? <p className="mb-1.5 text-[11.5px] text-muted">{label}</p> : null}
      <div className="space-y-1">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[12px] text-[#3A3A42]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: row.color }}
              />
              {row.name}
            </span>
            <span className="text-[12.5px] font-semibold tabular-nums">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ChartTooltip({ active, payload, label, format = formatInr, valueLabel }) {
  if (!active || !payload?.length) return null
  return (
    <TooltipCard
      label={label}
      rows={payload.map((entry) => ({
        name: valueLabel ?? entry.name,
        color: entry.color || entry.stroke || entry.fill,
        value: format(entry.value),
      }))}
    />
  )
}

/* ---------------------------------------------------------------- KpiTile */

export function KpiTile({
  label,
  value,
  change,
  goodWhen = 'up',
  compareText = 'vs previous period',
  spark,
  sparkColor = CHART.accent,
  loading = false,
}) {
  const direction = change?.direction ?? 'flat'
  const isGood =
    direction === 'flat' ? null : (direction === 'up') === (goodWhen === 'up')
  const Arrow = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : ArrowRight

  return (
    <Card as="article" className="p-5">
      <p className="text-[13px] text-muted">{label}</p>

      {loading ? (
        <div className="mt-3 space-y-3">
          <div className="h-7 w-28 animate-pulse rounded-md bg-[#EDEDF0]" />
          <div className="h-3 w-36 animate-pulse rounded-full bg-[#F1F1F4]" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums">
            {value}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
            <span
              className={cx(
                'inline-flex items-center gap-0.5 font-medium',
                isGood === true && 'text-[#186B45]',
                isGood === false && 'text-[#9A2B2B]',
                isGood === null && 'text-muted'
              )}
            >
              <Arrow size={13} strokeWidth={2} aria-hidden="true" />
              {direction === 'flat' ? 'No change' : `${change.value.toFixed(1)}%`}
            </span>
            <span className="text-muted">
              {isGood === false ? 'worse' : isGood === true ? 'better' : ''} {compareText}
            </span>
          </div>
        </>
      )}

      {spark?.length ? (
        <div className="mt-3 h-10" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={spark.map((v, i) => ({ i, v }))} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <Area
                type="monotone"
                dataKey="v"
                stroke={sparkColor}
                strokeWidth={1.5}
                fill="transparent"
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </Card>
  )
}

/* -------------------------------------------------------------- TrendChart */

export function TrendChart({
  data = [],
  comparison,
  height = 220,
  color = CHART.accent,
  valueFormat = formatInr,
  tickFormat = formatCompactInr,
  comparisonLabel = 'Previous period',
  valueLabel,
}) {
  const reduced = useReducedMotion()
  const rawId = useId().replace(/[:]/g, '')
  const gradientId = `trend-${rawId}`
  const rows = data.map((row, i) => ({
    ...row,
    previous: comparison?.[i]?.value ?? comparison?.[i] ?? null,
  }))

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.18} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="label" minTickGap={26} {...axisProps} />
          <YAxis width={54} tickFormatter={tickFormat} tickCount={4} {...axisProps} />
          <Tooltip
            content={<ChartTooltip format={valueFormat} valueLabel={valueLabel} />}
            cursor={{ stroke: 'rgba(15,15,20,0.14)', strokeWidth: 1 }}
          />
          {comparison ? (
            <Line
              name={comparisonLabel}
              type="monotone"
              dataKey="previous"
              stroke={CHART.compare}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={!reduced}
              animationDuration={340}
            />
          ) : null}
          <Area
            name={valueLabel ?? 'This period'}
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 0, fill: color }}
            isAnimationActive={!reduced}
            animationDuration={340}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/* --------------------------------------------------------------- Sparkline */

export function Sparkline({ values = [], height = 28, color = CHART.accent, className = '' }) {
  if (!values.length) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const width = 160
  const points = values
    .map((value, i) => {
      const x = (i / Math.max(1, values.length - 1)) * width
      const y = height - ((value - min) / span) * (height - 4) - 2
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`w-full ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/* ----------------------------------------------------------- SeriesChart */

export function SeriesChart({
  data = [],
  series = [{ key: 'value', label: 'Value', color: CHART.accent }],
  height = 240,
  valueFormat = formatInr,
  tickFormat = formatCompactInr,
  directLabels = false,
}) {
  const reduced = useReducedMotion()
  const last = data[data.length - 1]
  const singlePoint = data.length === 1

  // Nudge direct end labels apart when two lines finish on close values.
  const labelOffsets = (() => {
    if (!directLabels || !last) return {}
    const ordered = series
      .map((row) => ({ key: row.key, value: last[row.key] }))
      .filter((row) => row.value != null)
      .sort((a, b) => b.value - a.value)
    const maxVal = ordered[0]?.value ?? 0
    const minVal = ordered[ordered.length - 1]?.value ?? 0
    const span = Math.max(1, maxVal - minVal)
    const offsets = {}
    ordered.forEach((item, index) => {
      const prev = ordered[index - 1]
      if (prev && Math.abs(prev.value - item.value) / span < 0.09) {
        offsets[item.key] = (offsets[prev.key] ?? 0) + 12
      } else {
        offsets[item.key] = 0
      }
    })
    return offsets
  })()

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 8, right: directLabels ? 80 : 10, left: -6, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="label"
            {...axisProps}
            interval="preserveStartEnd"
            minTickGap={18}
          />
          <YAxis {...axisProps} tickFormatter={tickFormat} width={48} />
          <Tooltip
            cursor={{ stroke: CHART.grid, strokeWidth: 1 }}
            content={<ChartTooltip format={valueFormat} />}
          />
          {series.map((row) => (
            <Line
              key={row.key}
              type="monotone"
              dataKey={row.key}
              name={row.label}
              stroke={row.color}
              strokeWidth={row.dashed ? 1.5 : 2}
              strokeDasharray={row.dashed ? '4 4' : undefined}
              dot={singlePoint ? { r: 4, strokeWidth: 0, fill: row.color } : false}
              activeDot={{ r: 3.5, strokeWidth: 0, fill: row.color }}
              isAnimationActive={!reduced}
              animationDuration={340}
              connectNulls
            />
          ))}
          {directLabels
            ? series.map((row) => {
                const value = last?.[row.key]
                if (value == null) return null
                return (
                  <ReferenceDot
                    key={`${row.key}-label`}
                    x={last.label}
                    y={value}
                    r={0}
                    fill="none"
                    stroke="none"
                    isFront
                    label={{
                      value: row.label,
                      position: 'right',
                      dy: labelOffsets[row.key] ?? 0,
                      fill: row.color,
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                )
              })
            : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ---------------------------------------------------------------- BarChart */

export function BarChart({
  data = [],
  bars = [{ key: 'value', label: 'Value' }],
  horizontal = false,
  stacked = false,
  height = 220,
  valueFormat = formatInr,
  tickFormat = formatCompactInr,
  valueLabel,
  barSize,
  highlight,
}) {
  const reduced = useReducedMotion()
  const isNumeric = !horizontal
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart
          data={data}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 4, right: 8, left: horizontal ? 4 : -8, bottom: 0 }}
          barCategoryGap={horizontal ? '28%' : '34%'}
        >
          <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke={CHART.grid} />
          {horizontal ? (
            <>
              <XAxis type="number" tickFormatter={tickFormat} {...axisProps} />
              <YAxis type="category" dataKey="label" width={104} {...axisProps} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" minTickGap={16} {...axisProps} />
              <YAxis type="number" width={52} tickFormatter={tickFormat} tickCount={4} {...axisProps} />
            </>
          )}
          <Tooltip
            content={<ChartTooltip format={valueFormat} valueLabel={valueLabel} />}
            cursor={{ fill: 'rgba(15,15,20,0.035)' }}
          />
          {bars.map((bar) => (
            <Bar
              key={bar.key}
              dataKey={bar.key}
              name={bar.label}
              stackId={stacked ? 'stack' : undefined}
              fill={bar.color ?? CHART.accent}
              radius={
                stacked
                  ? [0, 0, 0, 0]
                  : horizontal
                    ? [0, 6, 6, 0]
                    : [6, 6, 0, 0]
              }
              barSize={barSize ?? (horizontal ? 14 : isNumeric ? 18 : 18)}
              isAnimationActive={!reduced}
              animationDuration={320}
            >
              {highlight
                ? data.map((row) => (
                    <Cell
                      key={row.label}
                      fill={
                        row.label === highlight
                          ? bar.color ?? CHART.accent
                          : bar.mutedColor ?? CHART.accentSoft
                      }
                    />
                  ))
                : null}
            </Bar>
          ))}
        </RBarChart>
      </ResponsiveContainer>
    </div>
  )
}

/* --------------------------------------------------------------- DonutChart */

export function DonutChart({
  data = [],
  total,
  centerLabel = 'Total',
  height = 200,
  valueFormat = formatInr,
  centerFormat = formatInr,
}) {
  const reduced = useReducedMotion()
  const sum = total ?? data.reduce((s, d) => s + d.value, 0)

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-5">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={1.5}
              stroke="none"
              isAnimationActive={!reduced}
              animationDuration={340}
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip format={valueFormat} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[11.5px] text-muted">{centerLabel}</p>
          <p className="mt-0.5 max-w-[86%] truncate text-[16px] font-semibold tracking-[-0.01em] tabular-nums">
            {centerFormat(sum)}
          </p>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2.5">
        {data.map((entry, i) => {
          const share = sum ? Math.round((entry.value / sum) * 100) : 0
          return (
            <li key={entry.name} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }}
                />
                <span className="truncate">{entry.name}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap tabular-nums text-muted">
                <span className="font-medium text-ink">{valueFormat(entry.value)}</span>
                <span className="hidden sm:inline"> · {share}%</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------- ProgressRing */

export function ProgressRing({ value = 0, size = 104, stroke = 9, label = 'complete', color = CHART.accent, center }) {
  const reduced = useReducedMotion()
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, value))
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label={`${Math.round(clamped)}% ${label}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EDEDF0"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: reduced ? 'none' : 'stroke-dashoffset 420ms ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={
              center
                ? 'text-[17px] font-semibold tracking-[-0.02em] tabular-nums'
                : 'text-[19px] font-semibold tracking-[-0.02em] tabular-nums'
            }
          >
            {center ?? `${Math.round(clamped)}%`}
          </span>
          <span className="text-[11px] text-muted">{label}</span>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- ProgressBar */

export function ProgressBar({
  label,
  value = 0,
  target = 100,
  caption,
  color = CHART.accent,
  height = 8,
}) {
  const reduced = useReducedMotion()
  const pct = Math.max(0, Math.min(100, (value / target) * 100))
  const over = value > target

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium">{label}</p>
        <p className="text-[12.5px] text-muted tabular-nums">
          {value.toLocaleString('en-IN')} of {target.toLocaleString('en-IN')}
        </p>
      </div>
      <div
        className="mt-2 w-full overflow-hidden rounded-full bg-[#EDEDF0]"
        style={{ height }}
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-label={label}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            background: over ? CHART.accentMid : color,
            transition: reduced ? 'none' : 'width 400ms ease-out',
          }}
        />
      </div>
      {caption ? <p className="mt-1.5 text-[11.5px] text-muted">{caption}</p> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ Heatmap */

const HEAT_STEPS = [
  'rgba(11,122,85,0.08)',
  'rgba(11,122,85,0.22)',
  'rgba(11,122,85,0.38)',
  'rgba(11,122,85,0.58)',
  'rgba(11,122,85,0.82)',
]

export function Heatmap({ days = [], hours = [], grid = [], max = 1, total = 0 }) {
  const [hover, setHover] = useState(null)
  if (!days.length || !hours.length) return null

  return (
    <div>
      <div className="overflow-x-auto scroll-thin">
        <div className="min-w-[520px]">
          <div
            className="grid items-center gap-1"
            style={{ gridTemplateColumns: `40px repeat(${hours.length}, minmax(0, 1fr))` }}
          >
            <span />
            {hours.map((h) => (
              <span key={h} className="pb-1 text-center text-[11px] text-muted">
                {h}
              </span>
            ))}

            {days.map((day, r) => (
              <div key={day} className="contents">
                <span className="pr-1 text-[11.5px] text-muted">{day}</span>
                {hours.map((h, c) => {
                  const value = grid[r]?.[c] ?? 0
                  const ratio = max ? value / max : 0
                  const step = value === 0 ? -1 : Math.min(4, Math.floor(ratio * 4.99))
                  const key = `${day}-${h}`
                  return (
                    <div
                      key={key}
                      className="relative"
                      onMouseEnter={() => setHover({ key, day, h, value })}
                      onMouseLeave={() => setHover(null)}
                    >
                      <div
                        role="img"
                        aria-label={`${day} ${h}:00, ${value} appointments`}
                        className={cx(
                          'h-7 w-full rounded-[6px] transition-shadow',
                          hover?.key === key && 'ring-2 ring-ink/20'
                        )}
                        style={{ background: step < 0 ? '#F1F1F4' : HEAT_STEPS[step] }}
                      />
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11.5px] text-muted">
          {total.toLocaleString('en-IN')} appointments · peak {max} in one hour
          {hover ? (
            <span className="ml-2 text-ink">
              {hover.day} {hover.h}:00 — {hover.value}
            </span>
          ) : null}
        </p>
        <div className="flex items-center gap-1.5 text-[11px] text-muted">
          <span>Fewer</span>
          {HEAT_STEPS.map((bg) => (
            <span key={bg} className="h-3 w-3 rounded-[3px]" style={{ background: bg }} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------- PractitionerTimeline */

export function PractitionerTimeline({
  rows = [],
  now = 12,
  start = 9,
  end = 20,
  emptyText = 'No appointments today',
}) {
  const span = end - start
  const pct = (v) => ((Math.max(start, Math.min(end, v)) - start) / span) * 100
  const total = rows.reduce((sum, row) => sum + row.items.length, 0)
  const nowLabel = `${String(Math.floor(now)).padStart(2, '0')}:${String(Math.round((now % 1) * 60)).padStart(2, '0')}`

  if (!rows.length || total === 0) {
    return <EmptyPlot text={emptyText} height={170} Icon={ArrowRight} />
  }

  return (
    <div>
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center gap-3">
            <p className="w-[104px] shrink-0 truncate text-[12px] text-muted sm:w-[132px]" title={row.name}>
              {row.name}
            </p>
            <div className="relative h-7 flex-1 overflow-hidden rounded-[8px] bg-[#F4F4F6]">
              {row.items.map((item, i) => (
                <div
                  key={item.id ?? i}
                  className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${pct(item.start)}%`,
                    width: `${Math.max(1.6, pct(item.end) - pct(item.start))}%`,
                    background: STATUS_COLORS[item.status] ?? CHART.accentSoft,
                  }}
                  title={`${item.time} ${item.label} — ${item.status}`}
                />
              ))}
              {now >= start && now <= end ? (
                <div className="absolute inset-y-0 w-px bg-ink/70" style={{ left: `${pct(now)}%` }} />
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center gap-3">
        <span className="w-[104px] shrink-0 sm:w-[132px]" />
        <div className="flex flex-1 justify-between text-[11px] text-muted">
          <span>{HOUR_LABEL(start)}</span>
          <span>{HOUR_LABEL(Math.round(start + span / 2))}</span>
          <span>{HOUR_LABEL(end)}</span>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[11.5px] text-muted">
        <span aria-hidden="true" className="inline-block h-3 w-px bg-ink/70" />
        Now {nowLabel}
      </p>
    </div>
  )
}

/* -------------------------------------------------------------- MiniTimeline */

const HOUR_LABEL = (h) => `${String(h).padStart(2, '0')}:00`

export function MiniTimeline({ items = [], now = 12, start = 8, end = 21, emptyText = 'No appointments today' }) {
  const span = end - start
  const pct = (v) => ((Math.max(start, Math.min(end, v)) - start) / span) * 100
  const ticks = [start, Math.round(start + span / 2), end]
  const nowInside = now >= start && now <= end

  if (!items.length) {
    return <EmptyPlot text={emptyText} height={150} Icon={ArrowRight} />
  }

  return (
    <div>
      <div className="relative h-[150px]">
        {/* Faint lane rules keep the mark cluster readable as a timeline. */}
        {[0, 1, 2].map((lane) => (
          <div
            key={lane}
            aria-hidden="true"
            className="absolute inset-x-0 h-px bg-[rgba(15,15,20,0.05)]"
            style={{ top: 34 + lane * 20 }}
          />
        ))}

        {items.map((item, i) => {
          const left = pct(item.start)
          const width = Math.max(1.4, pct(item.end) - left)
          const lane = i % 3
          return (
            <div
              key={item.id ?? i}
              className="absolute flex h-2.5 items-center"
              style={{ left: `${left}%`, width: `${width}%`, top: 24 + lane * 20 }}
            >
              <div
                className="h-2.5 w-full rounded-full"
                style={{ background: STATUS_COLORS[item.status] ?? CHART.accentSoft }}
                title={`${item.time} ${item.label} — ${item.status}`}
              />
            </div>
          )
        })}

        {nowInside ? (
          <div className="absolute inset-y-0 z-10" style={{ left: `${pct(now)}%` }}>
            <div className="h-full w-px bg-ink/70" />
            <span className="absolute -top-0.5 left-2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-medium text-white">
              Now{' '}
              {`${String(Math.floor(now)).padStart(2, '0')}:${String(Math.round((now % 1) * 60)).padStart(2, '0')}`}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-1 flex justify-between border-t border-line pt-2 text-[11.5px] text-muted">
        {ticks.map((t) => (
          <span key={t}>{HOUR_LABEL(t)}</span>
        ))}
      </div>

      <ul className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {items.slice(0, 6).map((item, i) => (
          <li key={item.id ?? i} className="flex items-center gap-2 text-[12.5px]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: STATUS_COLORS[item.status] ?? CHART.accentSoft }}
            />
            <span className="tabular-nums text-muted">{item.time}</span>
            <span className="truncate">{item.label}</span>
            <StatusPill status={item.status} className="ml-auto shrink-0 text-[10.5px]" />
          </li>
        ))}
      </ul>
    </div>
  )
}
