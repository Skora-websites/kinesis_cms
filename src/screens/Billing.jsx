import { useMemo, useState } from 'react'
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  ReceiptIndianRupee,
  RotateCcw,
  Wallet,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { usePatientUI } from '../lib/patientUI'
import {
  AGE_BUCKETS,
  buildBillingLedger,
  collectionsTrend,
  paymentModeSplit,
  paymentsForDay,
} from '../lib/billing'
import { clinicShortName, effectiveClinic } from '../lib/appointments'
import { formatInr } from '../lib/engine'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Pill,
  Table,
  inputClass,
} from '../components/ui'
import { BarChart, DonutChart, Segmented, Sparkline, TrendChart } from '../components/charts'
import { ReceiptPreview, RecordPaymentDrawer } from '../components/billing'

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: '3 months' },
]

const BUCKET_LABEL = Object.fromEntries(AGE_BUCKETS.map((bucket) => [bucket.id, bucket.label]))

const fmtTime = (date) =>
  date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export default function Billing() {
  const {
    roleKey,
    clinicId,
    extraPayments,
    paymentReversals,
    overrides,
    addPayment,
    reversePayment,
  } = useApp()
  const { notify, openPatient } = usePatientUI()

  const scopedClinicId = effectiveClinic(roleKey, clinicId)
  const clinicLabel =
    scopedClinicId === 'all' ? 'All clinics' : clinicShortName(scopedClinicId)

  const [period, setPeriod] = useState('month')
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentPatientId, setPaymentPatientId] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [sort, setSort] = useState({ key: 'amount', dir: 'desc' })
  const [reverseTarget, setReverseTarget] = useState(null)
  const [reason, setReason] = useState('')
  const [reverseError, setReverseError] = useState('')

  const ledger = useMemo(
    () =>
      buildBillingLedger({
        clinicId: scopedClinicId,
        extraPayments,
        reversals: paymentReversals,
        overrides,
      }),
    [scopedClinicId, extraPayments, paymentReversals, overrides]
  )

  const trend = useMemo(
    () =>
      collectionsTrend({
        period,
        clinicId: scopedClinicId,
        extraPayments,
        reversals: paymentReversals,
      }),
    [period, scopedClinicId, extraPayments, paymentReversals]
  )

  const modes = useMemo(
    () =>
      paymentModeSplit({
        from: trend.range.from,
        to: trend.range.to,
        clinicId: scopedClinicId,
        extraPayments,
        reversals: paymentReversals,
      }),
    [trend.range, scopedClinicId, extraPayments, paymentReversals]
  )

  const todayPayments = useMemo(
    () =>
      paymentsForDay({
        extraPayments,
        reversals: paymentReversals,
        clinicId: scopedClinicId,
      }),
    [extraPayments, paymentReversals, scopedClinicId]
  )

  const collectedToday = todayPayments.reduce((sum, row) => sum + row.netAmount, 0)
  const reversedToday = todayPayments.filter((row) => row.reversed).length

  const modesToday = useMemo(() => {
    const totals = new Map()
    for (const row of todayPayments) {
      totals.set(row.mode, (totals.get(row.mode) ?? 0) + row.netAmount)
    }
    return ['UPI', 'Card', 'Cash']
      .filter((mode) => (totals.get(mode) ?? 0) > 0)
      .map((mode) => ({ name: mode, value: Math.round(totals.get(mode)) }))
  }, [todayPayments])

  const spark = useMemo(() => {
    return collectionsTrend({
      period: 'week',
      clinicId: scopedClinicId,
      extraPayments,
      reversals: paymentReversals,
    }).data.map((row) => row.value)
  }, [scopedClinicId, extraPayments, paymentReversals])

  const ageData = AGE_BUCKETS.map((bucket) => ({
    label: bucket.label,
    value: Math.round(ledger.byAge[bucket.id] ?? 0),
  }))

  const duesRows = useMemo(() => {
    const rows = [...ledger.patients]
    const direction = sort.dir === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      if (sort.key === 'age') return (a.oldestAge - b.oldestAge) * direction
      return (a.amount - b.amount) * direction
    })
    return rows
  }, [ledger.patients, sort])

  const activity = useMemo(() => {
    const payments = todayPayments.map((row) => ({
      id: row.id,
      date: row.date,
      title: `${row.patientName} · ${formatInr(row.grossAmount)}`,
      detail: `${row.mode} · ${row.receiptNo}`,
      icon: ReceiptIndianRupee,
      reversed: row.reversed,
    }))
    const reversals = paymentReversals
      .filter((row) => scopedClinicId === 'all' || row.clinicId === scopedClinicId)
      .map((row) => ({
        id: row.id,
        date: row.date,
        title: `${row.patientName} · ${formatInr(row.amount)} reversed`,
        detail: `${row.reason} · ${row.mode}`,
        icon: RotateCcw,
        reversed: true,
      }))
    return [...payments, ...reversals]
      .sort((a, b) => b.date - a.date)
      .slice(0, 8)
  }, [todayPayments, paymentReversals, scopedClinicId])

  const toggleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' }
    )
  }

  const openPayment = (patientId = null) => {
    setPaymentPatientId(patientId)
    setPaymentOpen(true)
  }

  const handleSaved = (payment) => {
    const saved = addPayment(payment)
    setPaymentOpen(false)
    setPaymentPatientId(null)
    setReceipt(saved)
    notify(`${formatInr(payment.amount)} recorded via ${payment.mode}`)
  }

  const askReverse = (payment) => {
    setReverseTarget(payment)
    setReason('')
    setReverseError('')
  }

  const confirmReverse = () => {
    if (!reverseTarget) return
    if (reason.trim().length < 3) {
      setReverseError('Add a short reason for the reversal.')
      return
    }
    reversePayment(reverseTarget, reason)
    notify(`${formatInr(reverseTarget.grossAmount)} payment reversed`)
    setReverseTarget(null)
    setReason('')
    setReverseError('')
  }

  const sortHeader = (key, label) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium text-muted transition-colors hover:text-ink"
    >
      {label}
      {sort.key === key ? (
        sort.dir === 'asc' ? (
          <ChevronUp size={12} strokeWidth={2} aria-hidden="true" />
        ) : (
          <ChevronDown size={12} strokeWidth={2} aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown size={12} strokeWidth={1.75} aria-hidden="true" className="text-[#B4B4BA]" />
      )}
    </button>
  )

  const paymentColumns = [
    {
      key: 'time',
      header: 'Time',
      className: 'w-[74px]',
      render: (row) => <span className="tabular-nums text-muted">{fmtTime(row.date)}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => (
        <button
          type="button"
          onClick={() => openPatient(row.patientId)}
          className="max-w-full text-left"
        >
          <span className="block truncate text-[13.5px] font-medium underline-offset-2 hover:underline">
            {row.patientName}
          </span>
          <span className="mt-0.5 block truncate text-[11.5px] text-muted">
            {row.receiptNo} · {row.patientId}
          </span>
        </button>
      ),
    },
    {
      key: 'mode',
      header: 'Mode',
      className: 'w-[80px]',
      render: (row) => <Pill tone="grey">{row.mode}</Pill>,
    },
    {
      key: 'clinic',
      header: 'Clinic',
      className: 'w-[110px]',
      render: (row) => <span className="text-[13px]">{clinicShortName(row.clinicId)}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      className: 'w-[110px]',
      render: (row) => (
        <span
          className={`tabular-nums ${
            row.reversed ? 'text-muted line-through' : 'font-medium'
          }`}
        >
          {formatInr(row.grossAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'w-[110px]',
      render: (row) => (
        <Pill tone={row.reversed ? 'red' : 'green'} dot>
          {row.reversed ? 'Reversed' : 'Received'}
        </Pill>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" onClick={() => setReceipt(row)}>
            Receipt
          </Button>
          {row.reversed ? null : (
            <Button size="sm" onClick={() => askReverse(row)}>
              Reverse
            </Button>
          )}
        </div>
      ),
    },
  ]

  const dueColumns = [
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => (
        <button type="button" onClick={() => openPatient(row.id)} className="max-w-full text-left">
          <span className="block truncate text-[13.5px] font-medium underline-offset-2 hover:underline">
            {row.name}
          </span>
          <span className="mt-0.5 block truncate text-[11.5px] text-muted">
            {row.id} · {row.mobile}
          </span>
        </button>
      ),
    },
    {
      key: 'clinic',
      header: 'Clinic',
      className: 'w-[110px]',
      render: (row) => <span className="text-[13px]">{clinicShortName(row.clinicId)}</span>,
    },
    {
      key: 'age',
      header: sortHeader('age', 'Oldest due'),
      className: 'w-[130px]',
      render: (row) => (
        <span className="inline-flex flex-col">
          <span className="text-[13px] tabular-nums">{row.oldestAge} days</span>
          <span className="text-[11px] text-muted">{BUCKET_LABEL[row.bucket]}</span>
        </span>
      ),
    },
    {
      key: 'charges',
      header: 'Open charges',
      className: 'w-[110px]',
      render: (row) => <span className="tabular-nums text-muted">{row.charges}</span>,
    },
    {
      key: 'amount',
      header: sortHeader('amount', 'Outstanding'),
      align: 'right',
      className: 'w-[140px]',
      render: (row) => <span className="font-medium tabular-nums">{formatInr(row.amount)}</span>,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <Button size="sm" onClick={() => openPayment(row.id)}>
          Collect
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Billing</h2>
            <Pill tone="grey">{clinicLabel}</Pill>
            {roleKey === 'manager' ? <Pill tone="outline">Clinic locked</Pill> : null}
          </div>
          <p className="mt-1 text-[12.5px] text-muted">
            Collections, outstanding dues and receipts · {trend.range.label}
          </p>
        </div>
        <Button variant="primary" leftIcon={IndianRupee} onClick={() => openPayment()}>
          Record payment
        </Button>
      </Card>

      <section aria-label="Billing at a glance" className="grid gap-6 md:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-muted">Collected today</p>
            <Pill tone={collectedToday > 0 ? 'green' : reversedToday > 0 ? 'red' : 'grey'} dot>
              {collectedToday > 0 ? 'On track' : reversedToday > 0 ? 'All reversed' : 'No payments yet'}
            </Pill>
          </div>
          <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.03em] tabular-nums">
            {formatInr(collectedToday)}
          </p>
          <p className="mt-2.5 text-[12.5px] text-muted">
            {todayPayments.length
              ? `${todayPayments.length} ${
                  todayPayments.length === 1 ? 'payment' : 'payments'
                } · ${modesToday.map((mode) => mode.name).join(', ') || 'fully reversed'}`
              : 'Record a payment to start today’s collection'}
          </p>
          {spark?.length ? (
            <div className="mt-4">
              <Sparkline values={spark} height={28} />
            </div>
          ) : null}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-muted">Total outstanding</p>
            <Pill tone={ledger.patients.length ? 'amber' : 'green'} dot>
              {ledger.patients.length} patients
            </Pill>
          </div>
          <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.03em] tabular-nums text-[#8A5A10]">
            {formatInr(ledger.total)}
          </p>
          <p className="mt-2.5 text-[12.5px] text-muted">
            Oldest due {ledger.oldestAge} days ·{' '}
            {ledger.byAge['60+']
              ? `${formatInr(ledger.byAge['60+'])} over 60 days`
              : 'nothing over 60 days'}
          </p>
        </Card>
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Collections trend</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                This period vs previous · {trend.range.label} · {formatInr(trend.total)}
              </p>
            </div>
            <Segmented
              options={PERIOD_OPTIONS}
              value={period}
              onChange={setPeriod}
              label="Collections period"
            />
          </div>
          <div className="mt-5">
            {trend.total || trend.comparison.some(Boolean) ? (
              <TrendChart
                data={trend.data}
                comparison={trend.comparison}
                height={240}
                valueLabel="Collected"
                comparisonLabel="Previous period"
              />
            ) : (
              <EmptyState
                icon={ReceiptIndianRupee}
                title="No collections in this period"
                description="Record a payment to start the trend."
              />
            )}
          </div>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-4">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Payment modes</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Cash, UPI and card · {trend.range.label}
          </p>
          <div className="mt-4">
            {modes.length ? (
              <DonutChart
                data={modes}
                total={modes.reduce((sum, mode) => sum + mode.value, 0)}
                centerLabel="Collected"
                height={168}
              />
            ) : (
              <EmptyState icon={Wallet} title="No payments yet" description="Modes appear once a payment is taken." />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Dues by age</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Outstanding charges by how long they have been open
          </p>
          <div className="mt-5">
            <BarChart
              data={ageData}
              bars={[{ key: 'value', label: 'Outstanding' }]}
              height={210}
              valueLabel="Outstanding"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12px] text-muted">
            <span>
              Oldest due <span className="font-medium text-ink">{ledger.oldestAge} days</span>
            </span>
            <span>{ledger.patients.length} patients with a balance</span>
          </div>
        </Card>

        <Card className="overflow-hidden xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Today’s payments</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {todayPayments.length} {todayPayments.length === 1 ? 'payment' : 'payments'} · net{' '}
                {formatInr(collectedToday)}
                {reversedToday ? ` · ${reversedToday} reversed` : ''}
              </p>
            </div>
            <Pill tone="green" dot>
              Live
            </Pill>
          </div>
          <Table
            columns={paymentColumns}
            rows={todayPayments}
            rowKey="id"
            className="max-h-[470px] overflow-y-auto scroll-thin"
            empty={
              <EmptyState
                icon={ReceiptIndianRupee}
                title="No payments today"
                description="Record the first payment to see it here and on the receipt preview."
              />
            }
          />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Patients with dues</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {ledger.patients.length} patients · {formatInr(ledger.total)} outstanding across all
              open charges · sort by amount or age
            </p>
          </div>
          <Pill tone="amber">Needs collection</Pill>
        </div>
        <Table
          columns={dueColumns}
          rows={duesRows}
          rowKey="id"
          className="max-h-[540px] overflow-y-auto scroll-thin"
          empty={
            <EmptyState
              icon={Check}
              title="No outstanding dues"
              description="Every open charge is settled."
            />
          }
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Activity log</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Payments and reversals recorded today · reversals keep the original entry
          </p>
        </div>
        <ul className="divide-y divide-line/70">
          {activity.map((entry) => {
            const Icon = entry.icon
            return (
              <li key={entry.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${
                    entry.reversed ? 'bg-[#FBE7E7] text-[#9A2B2B]' : 'bg-[#E4F3EA] text-[#186B45]'
                  }`}
                >
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{entry.title}</p>
                  <p className="mt-0.5 truncate text-[12px] text-muted">{entry.detail}</p>
                </div>
                <span className="shrink-0 text-[11.5px] tabular-nums text-muted">
                  {fmtTime(entry.date)}
                </span>
              </li>
            )
          })}
        </ul>
        {activity.length === 0 ? (
          <p className="px-5 pb-5 text-[12.5px] text-muted sm:px-6">Nothing recorded yet today.</p>
        ) : null}
      </Card>

      <RecordPaymentDrawer
        open={paymentOpen}
        onClose={() => {
          setPaymentOpen(false)
          setPaymentPatientId(null)
        }}
        onSaved={handleSaved}
        defaultPatientId={paymentPatientId ?? undefined}
        clinicId={scopedClinicId}
      />

      <ReceiptPreview payment={receipt} onClose={() => setReceipt(null)} />

      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title="Reverse payment"
        description="The original payment stays on record. A reversal entry is added to the activity log."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setReverseTarget(null)}>Cancel</Button>
            <Button variant="primary" onClick={confirmReverse} disabled={reason.trim().length < 3}>
              Reverse payment
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {reverseTarget ? (
            <div className="rounded-[16px] border border-line bg-white px-4 py-3">
              <p className="text-[13.5px] font-medium">{reverseTarget.patientName}</p>
              <p className="mt-0.5 text-[12px] text-muted">
                {formatInr(reverseTarget.grossAmount)} · {reverseTarget.mode} ·{' '}
                {reverseTarget.receiptNo}
              </p>
            </div>
          ) : null}
          <Field label="Reason" htmlFor="reverse-reason" hint="Required. The patient’s activity log shows this text.">
            <textarea
              id="reverse-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setReverseError('')
              }}
              placeholder="e.g. Collected at the wrong clinic, re-entered under the correct patient"
              className={`${inputClass} h-auto min-h-[80px] resize-none py-2.5`}
            />
          </Field>
          <div aria-live="polite" className="min-h-[16px]">
            {reverseError ? <p className="text-[12.5px] text-[#9A2B2B]">{reverseError}</p> : null}
          </div>
        </div>
      </Modal>
    </div>
  )
}
