import { useMemo, useState } from 'react'
import { CalendarDays, CalendarX2, Clock3, GripVertical, MousePointerClick } from 'lucide-react'
import { Heatmap } from './charts'
import { Card, EmptyState, Pill, StatusPill, Table } from './ui'
import {
  DAY_END,
  DAY_HEIGHT,
  DAY_START,
  ROW_HEIGHT,
  STATUS_STYLE,
  WEEKDAYS,
  clinicShortName,
  dateKeyOf,
  endMinutes,
  formatDate,
  formatDateTime,
  formatWeekRange,
  hourSlots,
  isSameDay,
  practitionerMeta,
  startMinutes,
  visitLabel,
  weekDays,
} from '../lib/appointments'
import { NOW } from '../lib/engine'

const DAY_MINUTES = DAY_END - DAY_START

export function initialsOf(name) {
  return name
    .replace(/^Dr\.\s*/, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function StatusLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {['Booked', 'Checked in', 'Completed', 'No-show', 'Cancelled'].map((status) => (
        <span key={status} className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ background: STATUS_STYLE[status]?.dot ?? '#8A8A90' }}
          />
          {status}
        </span>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ insight strip */

function heatmapFor(rows, weekDate) {
  const days = WEEKDAYS
  const hours = Array.from({ length: 12 }, (_, i) => 8 + i)
  const grid = days.map(() => hours.map(() => 0))
  const keys = new Set(weekDays(weekDate).map(dateKeyOf))

  for (const appt of rows) {
    if (appt.status === 'Cancelled') continue
    if (!keys.has(appt.dateKey)) continue
    const dayIndex = (appt.date.getDay() + 6) % 7
    const hourIndex = hours.indexOf(appt.hour ?? appt.date.getHours())
    if (hourIndex >= 0) grid[dayIndex][hourIndex] += 1
  }

  const flat = grid.flat()
  return { days, hours, grid, max: Math.max(1, ...flat), total: flat.reduce((s, v) => s + v, 0) }
}

function InsightStat({ icon: Icon, label, value, note, tone = 'neutral' }) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ' +
          (tone === 'danger' ? 'bg-[#FBE7E7] text-[#9A2B2B]' : 'bg-[#F1F1F4] text-[#5C5C64]')
        }
      >
        <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] text-muted">{label}</p>
        <p className="mt-1 text-[30px] font-medium leading-none tracking-[-0.03em] tabular-nums">
          {value}
        </p>
        <p className="mt-2 text-[11.5px] leading-snug text-muted">{note}</p>
      </div>
    </div>
  )
}

export function InsightStrip({
  todayCount,
  todayNote,
  noShowCount,
  noShowNote,
  rows,
  weekDate,
}) {
  const heatmap = useMemo(() => heatmapFor(rows, weekDate), [rows, weekDate])

  return (
    <Card className="p-5 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-0">
        <div className="lg:col-span-3 lg:pr-6">
          <InsightStat
            icon={CalendarDays}
            label="Appointments today"
            value={todayCount}
            note={todayNote}
          />
        </div>

        <div className="border-t border-line pt-6 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <InsightStat
            icon={CalendarX2}
            label="No-shows this week"
            value={noShowCount}
            note={noShowNote}
            tone={noShowCount > 0 ? 'danger' : 'neutral'}
          />
        </div>

        <div className="border-t border-line pt-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Booking load</h2>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Day × hour, {formatWeekRange(weekDate)}
              </p>
            </div>
            <Pill tone="grey" className="text-[10.5px]">
              Busy slots
            </Pill>
          </div>
          <div className="mt-3">
            <Heatmap {...heatmap} />
          </div>
        </div>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------------ day view */

function layoutColumn(items) {
  const sorted = items
    .slice()
    .sort((a, b) => startMinutes(a) - startMinutes(b) || endMinutes(a) - endMinutes(b))
  const out = []
  let cluster = []
  let clusterEnd = -1

  const flush = () => {
    if (!cluster.length) return
    const laneEnds = []
    const placed = cluster.map((appt) => {
      const start = startMinutes(appt)
      const end = Math.min(DAY_END, endMinutes(appt))
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(0)
      }
      laneEnds[lane] = end
      return { appt, lane }
    })
    const lanes = Math.max(1, laneEnds.length)
    for (const item of placed) out.push({ ...item, lanes })
    cluster = []
    clusterEnd = -1
  }

  for (const appt of sorted) {
    const start = startMinutes(appt)
    const end = Math.min(DAY_END, endMinutes(appt))
    if (cluster.length && start >= clusterEnd) flush()
    cluster.push(appt)
    clusterEnd = Math.max(clusterEnd, end)
  }
  flush()
  return out
}

function Block({ appt, lane, lanes, onOpen, onDragStart, onDragEnd, dragging }) {
  const start = startMinutes(appt)
  const end = Math.min(DAY_END, endMinutes(appt))
  const top = ((start - DAY_START) / DAY_MINUTES) * DAY_HEIGHT
  const height = Math.max(ROW_HEIGHT + 8, ((end - start) / DAY_MINUTES) * DAY_HEIGHT - 2)
  const width = 100 / lanes
  const style = STATUS_STYLE[appt.status] ?? STATUS_STYLE.Booked
  const meta = practitionerMeta(appt.practitioner)

  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', appt.id)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart?.(appt.id)
      }}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(appt)}
      title={`${appt.time} · ${appt.patientName} · ${visitLabel(appt.type)} · ${appt.status}`}
      className={
        'group absolute z-10 overflow-hidden rounded-[7px] border-l-[3px] px-1.5 py-0.5 text-left shadow-[0_1px_2px_rgba(16,16,20,0.06)] transition-opacity ' +
        style.block +
        (dragging ? ' opacity-40' : '')
      }
      style={{
        top,
        height,
        left: `calc(${lane * width}% + 2px)`,
        width: `calc(${width}% - 4px)`,
      }}
      aria-label={`${appt.time}, ${appt.patientName}, ${visitLabel(appt.type)}, ${appt.status}. Open appointment.`}
    >
      <span className="block truncate text-[9.5px] font-semibold uppercase tracking-[0.02em] opacity-75">
        {appt.time} · {visitLabel(appt.type) === 'Physio session' ? 'Physio' : visitLabel(appt.type)}
      </span>
      <span className="mt-0.5 block truncate text-[11px] font-medium leading-[1.15]">
        {appt.patientName}
      </span>
      {height > 42 ? (
        <span className="mt-0.5 block truncate text-[9.5px] opacity-70">{meta.role}</span>
      ) : null}
    </button>
  )
}

function DayColumn({ practitioner, items, isToday, onOpen, onDrop, draggingId, setDraggingId }) {
  const [over, setOver] = useState(false)
  const placed = useMemo(() => layoutColumn(items), [items])
  const meta = practitionerMeta(practitioner)
  const initials = initialsOf(practitioner)

  const dropAt = (e) => {
    e.preventDefault()
    setOver(false)
    const rect = e.currentTarget.getBoundingClientRect()
    const raw = ((e.clientY - rect.top) / rect.height) * DAY_MINUTES + DAY_START
    const minutes = Math.max(
      DAY_START,
      Math.min(DAY_END - 15, Math.round(raw / 15) * 15)
    )
    onDrop({ practitioner, minutes })
  }

  return (
    <div className="relative min-w-[168px] flex-1 border-l border-line first:border-l-0">
      <div className="flex h-14 items-center gap-2 border-b border-line bg-[#FBFBFC] px-2">
        <span
          className={
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ' +
            (meta.role === 'Physio' ? 'bg-[#E4F3EA] text-[#186B45]' : 'bg-[#EDEDF0] text-[#414148]')
          }
        >
          {initials}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[12px] font-medium leading-tight">
            {practitioner}
          </span>
          <span className="block text-[10.5px] text-muted">
            {meta.role} · {items.length}
          </span>
        </span>
      </div>

      <div
        className={
          'relative transition-colors ' + (over ? 'bg-[#F5F5F7]' : 'bg-transparent')
        }
        style={{ height: DAY_HEIGHT }}
        onDragOver={(e) => {
          if (!draggingId) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          if (!over) setOver(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOver(false)
        }}
        onDrop={dropAt}
      >
        {hourSlots().map((hour) => (
          <div
            key={hour}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 border-t border-line"
            style={{ top: ((hour * 60 - DAY_START) / DAY_MINUTES) * DAY_HEIGHT }}
          />
        ))}
        {isToday ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, rgba(15,15,20,0.035) 0 1px, transparent 1px 18px)',
            }}
          />
        ) : null}

        {placed.map(({ appt, lane, lanes }) => (
          <Block
            key={appt.id}
            appt={appt}
            lane={lane}
            lanes={lanes}
            onOpen={onOpen}
            onDragStart={setDraggingId}
            onDragEnd={() => setDraggingId(null)}
            dragging={draggingId === appt.id}
          />
        ))}

        {!items.length ? (
          <p className="pointer-events-none absolute inset-x-0 top-6 text-center text-[11px] text-[#A0A0A6]">
            Free
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function DayBoard({ date, rows, practitioners, onOpen, onDrop }) {
  const [draggingId, setDraggingId] = useState(null)
  const isToday = isSameDay(date, NOW)
  const nowMinutes = NOW.getHours() * 60 + NOW.getMinutes()
  const nowInside = isToday && nowMinutes >= DAY_START && nowMinutes <= DAY_END

  const itemsByPractitioner = useMemo(() => {
    const map = new Map()
    for (const name of practitioners) map.set(name, [])
    for (const appt of rows) {
      if (appt.dateKey !== dateKeyOf(date)) continue
      if (startMinutes(appt) >= DAY_END) continue
      if (!map.has(appt.practitioner)) continue
      map.get(appt.practitioner).push(appt)
    }
    return map
  }, [rows, practitioners, date])

  if (!practitioners.length) {
    return (
      <Card>
        <EmptyState
          icon={CalendarDays}
          title="No practitioners in this filter"
          description="Choose another clinic or practitioner to see the day."
        />
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
            {formatDate(date)}
            {isToday ? <span className="ml-2 text-[12px] font-normal text-muted">Today</span> : null}
          </h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {practitioners.length} {practitioners.length === 1 ? 'practitioner' : 'practitioners'} ·
            15-minute slots · 8 AM to 8 PM
          </p>
        </div>
        <StatusLegend />
      </div>

      <div className="overflow-x-auto scroll-thin">
        <div className="flex" style={{ minWidth: 56 + practitioners.length * 168 }}>
          <div className="w-14 shrink-0 border-r border-line bg-[#FBFBFC]">
            <div className="h-14 border-b border-line" />
            <div className="relative" style={{ height: DAY_HEIGHT }}>
              {hourSlots().map((hour) => (
                <span
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-[10px] tabular-nums text-[#8A8A90]"
                  style={{ top: ((hour * 60 - DAY_START) / DAY_MINUTES) * DAY_HEIGHT }}
                >
                  {String(hour).padStart(2, '0')}:00
                </span>
              ))}
            </div>
          </div>

          <div className="relative flex min-w-0 flex-1">
            {practitioners.map((practitioner) => (
              <DayColumn
                key={practitioner}
                practitioner={practitioner}
                items={itemsByPractitioner.get(practitioner) ?? []}
                isToday={isToday}
                onOpen={onOpen}
                onDrop={onDrop}
                draggingId={draggingId}
                setDraggingId={setDraggingId}
              />
            ))}

            {nowInside ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 z-30"
                style={{ top: 56 + ((nowMinutes - DAY_START) / DAY_MINUTES) * DAY_HEIGHT }}
              >
                <div className="h-px w-full bg-ink/60" />
                <span className="absolute -top-2.5 right-2 rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white shadow-sm">
                  Now {String(NOW.getHours()).padStart(2, '0')}:
                  {String(NOW.getMinutes()).padStart(2, '0')}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[11.5px] text-muted sm:px-6">
        <span className="flex items-center gap-1.5">
          <GripVertical size={13} strokeWidth={1.5} aria-hidden="true" />
          Drag a block to move it to another slot.
        </span>
        <span className="flex items-center gap-1.5">
          <MousePointerClick size={13} strokeWidth={1.5} aria-hidden="true" />
          Click a block for details and actions.
        </span>
      </div>
    </Card>
  )
}

/* ----------------------------------------------------------------- week view */

function WeekCard({ appt, showClinic, onOpen }) {
  const style = STATUS_STYLE[appt.status] ?? STATUS_STYLE.Booked
  return (
    <button
      type="button"
      onClick={() => onOpen(appt)}
      className={
        'block w-full rounded-[10px] border-l-[3px] px-2 py-1.5 text-left shadow-[0_1px_2px_rgba(16,16,20,0.04)] transition-transform hover:-translate-y-px ' +
        style.block
      }
      title={`${formatDateTime(appt.date)} · ${appt.patientName} · ${visitLabel(appt.type)}`}
    >
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[10px] font-semibold tabular-nums">{appt.time}</span>
        {showClinic ? (
          <span className="truncate text-[9px] font-normal opacity-70">
            {clinicShortName(appt.clinicId)}
          </span>
        ) : null}
      </span>
      <span className="mt-0.5 block truncate text-[12px] font-medium leading-tight">
        {appt.patientName}
      </span>
      <span className="mt-0.5 block truncate text-[10px] opacity-75">
        {visitLabel(appt.type)} · {appt.practitioner.replace(/^Dr\.\s*/, '')}
      </span>
    </button>
  )
}

export function WeekBoard({ date, rows, onOpen, showClinic }) {
  const days = weekDays(date)
  const grouped = useMemo(() => {
    const map = new Map(days.map((d) => [dateKeyOf(d), []]))
    for (const appt of rows) {
      const list = map.get(appt.dateKey)
      if (list) list.push(appt)
    }
    for (const list of map.values()) {
      list.sort((a, b) => startMinutes(a) - startMinutes(b))
    }
    return map
  }, [rows, days])

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{formatWeekRange(date)}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {rows.length} {rows.length === 1 ? 'appointment' : 'appointments'} this week
          </p>
        </div>
        <StatusLegend />
      </div>

      <div className="overflow-x-auto scroll-thin">
        <div className="grid min-w-[980px] grid-cols-7 divide-x divide-line">
          {days.map((day) => {
            const key = dateKeyOf(day)
            const list = grouped.get(key) ?? []
            const isToday = isSameDay(day, NOW)
            return (
              <div key={key} className={'min-h-[460px] ' + (isToday ? 'bg-[#F7F8FA]' : 'bg-white/30')}>
                <div className="border-b border-line px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted">
                    {formatDate(day).split(' ')[0]}
                  </p>
                  <p className="mt-0.5 flex items-center gap-2 text-[15px] font-medium tabular-nums">
                    {day.getDate()} {day.toLocaleDateString('en-GB', { month: 'short' })}
                    {isToday ? <Pill tone="green" dot className="text-[9.5px]">Today</Pill> : null}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {list.length} {list.length === 1 ? 'visit' : 'visits'}
                  </p>
                </div>

                <div className="space-y-1.5 p-2">
                  {list.length ? (
                    list.map((appt) => (
                      <WeekCard key={appt.id} appt={appt} showClinic={showClinic} onOpen={onOpen} />
                    ))
                  ) : (
                    <p className="rounded-[10px] border border-dashed border-line px-2 py-4 text-center text-[10.5px] text-[#A0A0A6]">
                      No appointments
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

/* ----------------------------------------------------------------- list view */

export function AppointmentList({ rows, onOpen }) {
  const columns = [
    {
      key: 'when',
      header: 'When',
      className: 'w-[132px]',
      render: (row) => (
        <div>
          <p className="text-[12px] text-muted">{formatDate(row.date)}</p>
          <p className="mt-0.5 font-medium tabular-nums">{row.time}</p>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      className: 'w-[28%]',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.patientName}</p>
          <p className="truncate text-[12px] text-muted">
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
          <p className="truncate">{visitLabel(row.type)}</p>
          <p className="truncate text-[12px] text-muted">{row.practitioner}</p>
        </div>
      ),
    },
    {
      key: 'clinic',
      header: 'Clinic',
      render: (row) => <span className="text-[13px] text-[#3A3A42]">{clinicShortName(row.clinicId)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      className: 'w-[140px]',
      render: (row) => <StatusPill status={row.status} />,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <button
          type="button"
          onClick={() => onOpen(row)}
          className="inline-flex min-h-[40px] items-center rounded-full px-3 text-[12.5px] font-medium text-ink underline-offset-2 hover:underline"
        >
          Open
        </button>
      ),
    },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Appointment list</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {rows.length} {rows.length === 1 ? 'appointment' : 'appointments'} in this week
          </p>
        </div>
        <StatusLegend />
      </div>

      <Table
        columns={columns}
        rows={rows}
        rowKey="id"
        empty={
          <EmptyState
            icon={Clock3}
            title="No appointments in this view"
            description="Try another week, clinic or practitioner."
          />
        }
      />
    </Card>
  )
}
