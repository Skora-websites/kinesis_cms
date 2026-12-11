import { useEffect, useId, useRef } from 'react'
import { ChevronDown, X } from 'lucide-react'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/* ------------------------------------------------------------------ Card */

export function Card({ as: Tag = 'section', className = '', solid = false, children, ...props }) {
  return (
    <Tag
      className={cx(
        'rounded-[24px] border border-line shadow-card',
        solid ? 'bg-white' : 'frost',
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  )
}

/* ---------------------------------------------------------------- Button */

const BUTTON_VARIANTS = {
  primary: 'bg-ink text-white hover:bg-[#26262e] active:bg-[#0b0b0f]',
  secondary: 'bg-[#EDEDF0] text-ink hover:bg-[#E4E4E8] active:bg-[#DCDCE1]',
  quiet: 'bg-transparent text-muted hover:bg-[#EDEDF0] hover:text-ink',
  white: 'bg-white text-ink hover:bg-white/90',
}

export function Button({
  variant = 'secondary',
  className = '',
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  size = 'md',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full font-medium transition-colors',
        size === 'sm' ? 'px-3.5 text-[13px]' : 'px-5 text-[14px]',
        BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.secondary,
        className
      )}
      {...props}
    >
      {LeftIcon ? <LeftIcon size={16} strokeWidth={1.5} aria-hidden="true" /> : null}
      {props.children}
      {RightIcon ? <RightIcon size={16} strokeWidth={1.5} aria-hidden="true" /> : null}
    </button>
  )
}

/* ------------------------------------------------------------------ Pill */

const TONES = {
  grey: 'bg-[#EDEDF0] text-[#4A4A52]',
  white: 'bg-white text-ink',
  green: 'bg-[#E4F3EA] text-[#186B45]',
  blue: 'bg-[#E7EEFC] text-[#204E9C]',
  amber: 'bg-[#FBEFDC] text-[#8A5A10]',
  red: 'bg-[#FBE7E7] text-[#9A2B2B]',
  outline: 'border border-[rgba(15,15,20,0.10)] text-muted',
}

export function Pill({ tone = 'grey', className = '', dot = false, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium leading-none',
        TONES[tone] ?? TONES.grey,
        className
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cx(
            'h-1.5 w-1.5 rounded-full',
            tone === 'green' && 'bg-[#1B8455]',
            tone === 'blue' && 'bg-[#2A5BB5]',
            tone === 'amber' && 'bg-[#A97219]',
            tone === 'red' && 'bg-[#B23A3A]',
            (tone === 'grey' || tone === 'white') && 'bg-[#8A8A90]'
          )}
        />
      ) : null}
      {children}
    </span>
  )
}

/* ------------------------------------------------------------- StatusPill */

const STATUS_TONE = {
  Booked: 'blue',
  'Checked in': 'green',
  Waiting: 'amber',
  Completed: 'grey',
  Cancelled: 'red',
  'No-show': 'red',
  Due: 'amber',
  Paid: 'green',
}

export function StatusPill({ status, className = '' }) {
  return (
    <Pill tone={STATUS_TONE[status] ?? 'grey'} dot className={className}>
      {status}
    </Pill>
  )
}

/* ------------------------------------------------------------- HeroMetric */

// Deep enough that white text keeps its contrast on every part of the tile.
const GRADIENTS = {
  green: 'from-[#0B7A55] via-[#096B4B] to-[#07533A]',
  orange: 'from-[#A9530E] via-[#97470A] to-[#7E3803]',
}

function SparkLine({ values, height = 34 }) {
  if (!values?.length) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const width = 240
  const points =
    values.length === 1
      ? `0,${height / 2} ${width},${height / 2}`
      : values
          .map((v, i) => {
            const x = (i / Math.max(1, values.length - 1)) * width
            const y = height - ((v - min) / span) * (height - 4) - 2
            return `${x.toFixed(1)},${y.toFixed(1)}`
          })
          .join(' ')

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-[34px] w-full"
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

export function HeroMetric({ label, value, pill, note, tone = 'green', spark, className = '' }) {
  return (
    <Card
      as="article"
      className={cx(
        'relative isolate overflow-hidden border-0 text-white shadow-[0_18px_44px_-24px_rgba(16,16,20,0.55)]',
        'bg-gradient-to-br',
        GRADIENTS[tone] ?? GRADIENTS.green,
        className
      )}
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-6">
        <p className="text-[13px] font-medium text-white">{label}</p>
        {pill ? <Pill tone="white">{pill}</Pill> : null}
      </div>
      <p className="dot-num mt-5 px-6 text-[40px] leading-[0.95] text-white sm:text-[44px]">{value}</p>
      {note ? <p className="px-6 pb-1 pt-3 text-[12px] leading-snug text-white">{note}</p> : null}
      {spark?.length ? (
        <div className="mt-4 px-6 pb-4" aria-hidden="true">
          <SparkLine values={spark} />
        </div>
      ) : (
        <div aria-hidden="true" className="relative mt-5 h-[18px]">
          <div className="tick-scale absolute inset-x-4 bottom-0" />
          <div className="tick-scale-major absolute inset-x-4 bottom-0" />
        </div>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ Tabs */

export function Tabs({ tabs, value, onChange, label = 'Filter', className = '' }) {
  const id = useId()
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cx('flex flex-wrap items-center gap-1 rounded-full bg-[#F1F1F4] p-1', className)}
    >
      {tabs.map((tab) => {
        const active = tab.value === value
        return (
          <button
            key={tab.value}
            id={`${id}-${tab.value}`}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cx(
              'rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors',
              active
                ? 'bg-white text-ink shadow-[0_1px_2px_rgba(16,16,20,0.10)]'
                : 'text-muted hover:text-ink'
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' ? (
              <span className={cx('ml-1.5 tabular-nums', active ? 'text-muted' : 'text-[#9A9AA0]')}>
                {tab.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/* ----------------------------------------------------------------- Table */

export function Table({ columns, rows, rowKey, empty, className = '' }) {
  return (
    <div className={cx('w-full overflow-x-auto scroll-thin', className)}>
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead>
          <tr className="border-b border-line">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cx(
                  'whitespace-nowrap px-4 py-3 text-[12px] font-medium text-muted',
                  col.align === 'right' && 'text-right',
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-2">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr
                key={(typeof rowKey === 'function' ? rowKey(row, i) : row[rowKey]) ?? i}
                className="border-b border-line/70 transition-colors last:border-0 hover:bg-white/60"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cx(
                      'px-4 py-3.5 align-middle text-[14px]',
                      col.align === 'right' && 'text-right',
                      col.className
                    )}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

/* ----------------------------------------------------------- Modal/Drawer */

function useOverlay(open, onClose) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
      if (e.key === 'Tab' && ref.current) {
        const nodes = ref.current.querySelectorAll(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (nodes.length === 0) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => ref.current?.focus(), 20)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      window.clearTimeout(t)
    }
  }, [open, onClose])

  return ref
}

export function Modal({ open, onClose, title, description, children, footer, width = 'max-w-[480px]' }) {
  const ref = useOverlay(open, onClose)
  const titleId = useId()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-[#14141A]/25 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'relative flex max-h-[calc(100dvh-1.5rem)] w-full flex-col rounded-[28px] bg-white p-6 shadow-[0_40px_90px_-30px_rgba(16,16,20,0.45)] sm:max-h-[calc(100dvh-3rem)] sm:p-7',
          width
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-[17px] font-semibold tracking-[-0.01em]">
              {title}
            </h2>
            {description ? <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-[#EDEDF0] hover:text-ink"
          >
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto scroll-thin">{children}</div>
        {footer ? <div className="mt-6 flex shrink-0 justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, description, children, footer }) {
  const ref = useOverlay(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-[#14141A]/20 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute right-0 top-0 flex h-full w-full max-w-[400px] flex-col rounded-l-[28px] bg-[#FBFBFC] shadow-[-24px_0_70px_-30px_rgba(16,16,20,0.35)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
            {description ? <p className="mt-1 text-[13px] text-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-[#EDEDF0] hover:text-ink"
          >
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto scroll-thin px-6 py-5">{children}</div>
        {footer ? <footer className="border-t border-line px-6 py-4">{footer}</footer> : null}
      </aside>
    </div>
  )
}

/* ------------------------------------------------------------- EmptyState */

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={cx('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      {Icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#F1F1F4] text-[#5C5C64]">
          <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
        </div>
      ) : null}
      <p className="text-[15px] font-medium">{title}</p>
      {description ? <p className="mt-1.5 max-w-[380px] text-[13px] leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

/* --------------------------------------------------------- Form controls */

export function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-muted">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
    </div>
  )
}

export const inputClass =
  'h-11 w-full rounded-[14px] border border-[rgba(15,15,20,0.10)] bg-white px-3.5 text-[14px] text-ink placeholder:text-[#9A9AA0] focus:border-[rgba(15,15,20,0.24)]'

export function Input(props) {
  return <input {...props} className={cx(inputClass, props.className)} />
}

export function Select({ children, className, ...props }) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cx(inputClass, 'appearance-none bg-white pr-9', className)}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={1.5}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A90]"
      />
    </div>
  )
}
