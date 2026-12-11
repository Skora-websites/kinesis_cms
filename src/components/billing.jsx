import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Download,
  FileText,
  Printer,
  Search,
  UploadCloud,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { usePatientUI } from '../lib/patientUI'
import { NOW, clinicsById, dayKey, formatInr } from '../lib/engine'
import {
  buildBillingLedger,
  longDate,
  receiptHtml,
  receiptItemsFor,
  receiptNoFor,
  shortDate,
} from '../lib/billing'
import { Button, Drawer, Field, Input, Modal, Pill, inputClass } from './ui'

const MODES = ['Cash', 'UPI', 'Card']
const REPORT_TYPES = ['X-ray', 'MRI', 'Blood test', 'Other']

/* --------------------------------------------------------- record payment */

export function RecordPaymentDrawer({
  open,
  onClose,
  onSaved,
  defaultPatientId,
  clinicId = 'all',
}) {
  const { extraPayments, paymentReversals } = useApp()
  const { patients } = usePatientUI()

  const [patientId, setPatientId] = useState(defaultPatientId ?? '')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(!defaultPatientId)
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('UPI')
  const [note, setNote] = useState('')
  const [selectedCharges, setSelectedCharges] = useState([])
  const [error, setError] = useState('')

  const ledger = useMemo(
    () =>
      buildBillingLedger({
        clinicId,
        extraPayments,
        reversals: paymentReversals,
      }),
    [clinicId, extraPayments, paymentReversals]
  )

  const selected = patients.find((p) => p.id === patientId) ?? null
  const patientRow = ledger.patientsByPatient.get(patientId) ?? null
  const charges = ledger.chargesByPatient.get(patientId) ?? []
  const due = patientRow?.amount ?? 0
  const balance = Math.max(0, due - (Number(amount) || 0))
  const selectedTotal = charges
    .filter((charge) => selectedCharges.includes(charge.id))
    .reduce((sum, charge) => sum + charge.outstanding, 0)

  const seedPatient = (id) => {
    const lines = ledger.chargesByPatient.get(id) ?? []
    const ids = lines.map((line) => line.id)
    setPatientId(id)
    setSelectedCharges(ids)
    setAmount(String(lines.reduce((sum, line) => sum + line.outstanding, 0) || ''))
    setSearching(false)
    setQuery('')
    setError('')
  }

  useEffect(() => {
    if (!open) return
    setMode('UPI')
    setNote('')
    setError('')
    setQuery('')
    if (defaultPatientId) {
      const lines = ledger.chargesByPatient.get(defaultPatientId) ?? []
      setPatientId(defaultPatientId)
      setSelectedCharges(lines.map((line) => line.id))
      setAmount(String(lines.reduce((sum, line) => sum + line.outstanding, 0) || ''))
      setSearching(false)
    } else {
      setPatientId('')
      setSelectedCharges([])
      setAmount('')
      setSearching(true)
    }
    // The drawer opens fresh; ledger snapshots at that moment are enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultPatientId])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return patients.slice(0, 6)
    const digits = q.replace(/\D/g, '')
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (digits.length >= 3 && p.mobile.replace(/\D/g, '').includes(digits))
      )
      .slice(0, 8)
  }, [patients, query])

  const toggleCharge = (id) => {
    setSelectedCharges((prev) => {
      const next = prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]
      const total = charges
        .filter((charge) => next.includes(charge.id))
        .reduce((sum, charge) => sum + charge.outstanding, 0)
      setAmount(total ? String(Math.round(total)) : '')
      return next
    })
    setError('')
  }

  const allSelected = charges.length > 0 && selectedCharges.length === charges.length

  const toggleAll = () => {
    if (allSelected) {
      setSelectedCharges([])
      setAmount('')
    } else {
      setSelectedCharges(charges.map((charge) => charge.id))
      setAmount(String(Math.round(charges.reduce((sum, charge) => sum + charge.outstanding, 0))))
    }
    setError('')
  }

  const save = () => {
    if (!selected) {
      setError('Choose a patient first.')
      return
    }
    const value = Number(amount)
    if (!value || value <= 0) {
      setError('Enter an amount above zero.')
      return
    }

    const chosen = charges.filter((charge) => selectedCharges.includes(charge.id))
    const exact = chosen.length > 0 && Math.abs(selectedTotal - value) < 1
    const items = exact
      ? chosen.map((charge) => ({
          service: `${charge.service} · ${shortDate(charge.date)}`,
          sessions: charge.sessions,
          amount: Math.round(charge.outstanding),
        }))
      : [
          {
            service: chosen.length
              ? `Part payment against ${chosen.length} open ${chosen.length === 1 ? 'charge' : 'charges'}`
              : 'Clinic services',
            sessions: 1,
            amount: value,
          },
        ]

    const payment = {
      patientId: selected.id,
      patientName: selected.name,
      mobile: selected.mobile,
      amount: value,
      mode,
      note: note.trim(),
      clinicId:
        clinicId !== 'all'
          ? clinicId
          : patientRow?.clinicId ?? selected.firstVisitClinic ?? 'noida',
      chargeIds: selectedCharges,
      items,
      dueBefore: due,
      dueAfter: balance,
    }
    onSaved(payment)
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Record payment"
      description="The patient’s due and every chart update as soon as you save."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={save}
            disabled={!selected || !Number(amount) || Number(amount) <= 0}
          >
            Save payment
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {selected && !searching ? (
          <div className="rounded-[18px] border border-line bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium">{selected.name}</p>
                <p className="mt-0.5 truncate text-[12px] text-muted">
                  {selected.id} · {selected.mobile}
                </p>
              </div>
              <Button size="sm" variant="quiet" onClick={() => setSearching(true)}>
                Change
              </Button>
            </div>
            <div className="mt-4 rounded-[14px] bg-[#F7F7F8] px-4 py-3">
              <p className="text-[11.5px] text-muted">Current due</p>
              <p className="mt-1 text-[28px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[#8A5A10]">
                {formatInr(due)}
              </p>
              <p className="mt-1.5 text-[11.5px] text-muted">
                {due > 0
                  ? `${charges.length} open ${charges.length === 1 ? 'charge' : 'charges'} · oldest ${patientRow?.oldestAge ?? 0} days`
                  : 'No open charges. A payment here is treated as an advance.'}
              </p>
            </div>
          </div>
        ) : (
          <div>
            <Field label="Find the patient" htmlFor="pay-search">
              <div className="relative">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8A90]"
                />
                <Input
                  id="pay-search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, mobile or patient ID"
                  className="pl-10"
                />
              </div>
            </Field>

            <div className="mt-3 max-h-[220px] overflow-y-auto scroll-thin">
              {results.length ? (
                <ul className="divide-y divide-line/70">
                  {results.map((patient) => {
                    const row = ledger.patientsByPatient.get(patient.id)
                    return (
                      <li key={patient.id}>
                        <button
                          type="button"
                          onClick={() => seedPatient(patient.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-[#F5F5F7]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13.5px] font-medium">{patient.name}</span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                              {patient.id} · {patient.mobile}
                            </span>
                          </span>
                          <span className="shrink-0 text-right text-[12px] tabular-nums text-muted">
                            {row ? formatInr(row.amount) : 'No dues'}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="px-2 py-6 text-center text-[13px] text-muted">
                  No patient matches “{query}”.
                </p>
              )}
            </div>
          </div>
        )}

        {selected ? (
          <>
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-medium">Charges</p>
                {charges.length ? (
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                  >
                    {allSelected ? 'Clear all' : 'Select all'}
                  </button>
                ) : null}
              </div>

              <ul className="mt-2 space-y-2">
                {charges.length ? (
                  charges.map((charge) => {
                    const active = selectedCharges.includes(charge.id)
                    return (
                      <li key={charge.id}>
                        <button
                          type="button"
                          onClick={() => toggleCharge(charge.id)}
                          aria-pressed={active}
                          className={`flex w-full items-center gap-3 rounded-[14px] border px-3.5 py-3 text-left transition-colors ${
                            active
                              ? 'border-[rgba(15,15,20,0.18)] bg-white'
                              : 'border-line bg-white/60 hover:bg-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border ${
                              active ? 'border-ink bg-ink text-white' : 'border-[#C9C9CF] bg-white'
                            }`}
                          >
                            {active ? <Check size={11} strokeWidth={2.5} /> : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium">
                              {charge.service} · {shortDate(charge.date)}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                              {charge.sessions} {charge.sessions === 1 ? 'session' : 'sessions'} ·{' '}
                              {charge.clinicName}
                            </span>
                          </span>
                          <span className="shrink-0 text-[13px] font-medium tabular-nums">
                            {formatInr(charge.outstanding)}
                          </span>
                        </button>
                      </li>
                    )
                  })
                ) : (
                  <li className="rounded-[14px] border border-line bg-white px-3.5 py-3 text-[12.5px] text-muted">
                    No open charges. Enter any amount to record an advance.
                  </li>
                )}
              </ul>
            </div>

            <Field label="Amount received (₹)" htmlFor="pay-amount">
              <Input
                id="pay-amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value.replace(/[^\d]/g, ''))
                  setError('')
                }}
                placeholder="0"
              />
            </Field>

            <div>
              <p className="mb-1.5 text-[13px] font-medium text-muted">Payment mode</p>
              <div role="group" aria-label="Payment mode" className="flex flex-wrap gap-2">
                {MODES.map((option) => {
                  const active = mode === option
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMode(option)}
                      className={`min-h-[40px] rounded-full px-4 text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-ink text-white'
                          : 'bg-[#EDEDF0] text-[#4A4A52] hover:bg-[#E4E4E8]'
                      }`}
                    >
                      {option}
                    </button>
                  )
                })}
              </div>
            </div>

            <Field label="Note" htmlFor="pay-note" hint="Optional. Appears on the receipt and the activity log.">
              <textarea
                id="pay-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Part payment against the November plan"
                className={`${inputClass} h-auto min-h-[66px] resize-none py-2.5`}
              />
            </Field>

            <div className="rounded-[16px] border border-line bg-white px-4 py-3">
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-muted">Balance after this payment</span>
                <span className="font-semibold tabular-nums">{formatInr(balance)}</span>
              </div>
              {Number(amount) > due ? (
                <p className="mt-1.5 text-[11.5px] text-[#8A5A10]">
                  This is more than the current due and will be kept as an advance.
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        <div aria-live="polite" className="min-h-[16px]">
          {error ? <p className="text-[12.5px] text-[#9A2B2B]">{error}</p> : null}
        </div>
      </div>
    </Drawer>
  )
}

/* --------------------------------------------------------------- receipt */

function downloadReceipt(payment, branding) {
  const html = receiptHtml(payment, branding)
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `receipt-${String(payment.receiptNo ?? receiptNoFor(payment)).replace(/[^\w-]+/g, '-')}.html`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ReceiptPreview({ payment, onClose }) {
  const { branding } = useApp()

  useEffect(() => {
    if (!payment) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [payment, onClose])

  if (!payment) return null

  const clinic = clinicsById[payment.clinicId]
  const brandTitle = branding?.headerTitle || 'Kinesis Physiocare'
  const brandSubtitle = branding?.headerSubtitle || ''
  const items = payment.items?.length ? payment.items : receiptItemsFor(payment)
  const total = items.reduce((sum, item) => sum + item.amount, 0)
  const gross = payment.grossAmount ?? payment.amount
  const dueAfter = payment.dueAfter

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#14141A]/30 p-4 backdrop-blur-[2px] sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Payment receipt"
    >
      <div className="mx-auto max-w-[820px]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-white">Receipt preview</p>
          <div className="flex gap-2">
            <Button size="sm" leftIcon={Download} onClick={() => downloadReceipt(payment, branding)}>
              Download
            </Button>
            <Button size="sm" leftIcon={Printer} onClick={() => window.print()}>
              Print
            </Button>
            <Button size="sm" variant="white" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>

        <div className="print-sheet mx-auto w-full rounded-[6px] bg-white p-8 shadow-[0_30px_80px_-30px_rgba(16,16,20,0.6)] sm:p-12">
          <div className="flex items-start justify-between border-b border-[#E5E5E8] pb-5">
            <div className="flex items-start gap-3">
              {branding?.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt={brandTitle}
                  className="h-10 w-10 shrink-0 rounded-[10px] object-cover"
                />
              ) : null}
              <div>
                <p className="text-[18px] font-semibold tracking-[-0.01em]">{brandTitle}</p>
                {brandSubtitle ? (
                  <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">{brandSubtitle}</p>
                ) : null}
                <p className="mt-1 text-[12px] text-[#6E6E73]">{clinic?.name ?? 'Kinesis'}</p>
                <p className="text-[12px] text-[#6E6E73]">{clinic?.address ?? ''}</p>
              </div>
            </div>
            <div className="text-right text-[12px] text-[#6E6E73]">
              <p className="font-medium text-ink">Receipt</p>
              <p className="mt-0.5">{payment.receiptNo ?? receiptNoFor(payment)}</p>
              <p>{longDate(payment.date)}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-[12.5px]">
            <div>
              <p className="text-[#6E6E73]">Patient</p>
              <p className="mt-0.5 font-medium">{payment.patientName}</p>
              <p className="text-[#6E6E73]">
                {payment.patientId} · {payment.mobile}
              </p>
            </div>
            <div>
              <p className="text-[#6E6E73]">Payment</p>
              <p className="mt-0.5 font-medium">{payment.mode}</p>
              <p className="text-[#6E6E73]">Received {formatInr(gross)}</p>
            </div>
          </div>

          <table className="mt-8 w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E5E8] text-[#6E6E73]">
                <th className="py-2 font-medium">Service</th>
                <th className="py-2 text-right font-medium">Sessions</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={`${item.service}-${i}`} className="border-b border-[#F0F0F2]">
                  <td className="py-2.5">{item.service}</td>
                  <td className="py-2.5 text-right tabular-nums">{item.sessions ?? 1}</td>
                  <td className="py-2.5 text-right tabular-nums">{formatInr(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto mt-5 w-full max-w-[300px] text-[12.5px]">
            <div className="flex justify-between py-1">
              <span className="text-[#6E6E73]">Total</span>
              <span className="tabular-nums">{formatInr(total)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#6E6E73]">Amount received</span>
              <span className="tabular-nums">{formatInr(gross)}</span>
            </div>
            {dueAfter == null ? null : (
              <div className="flex justify-between py-1">
                <span className="text-[#6E6E73]">Balance after payment</span>
                <span className="tabular-nums">{formatInr(dueAfter)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-[#E5E5E8] pt-3 text-[15px] font-semibold">
              <span>Paid</span>
              <span className="tabular-nums">{formatInr(gross)}</span>
            </div>
          </div>

          {payment.note ? (
            <p className="mt-6 text-[12px] leading-relaxed text-[#3A3A42]">
              <span className="font-medium">Note: </span>
              {payment.note}
            </p>
          ) : null}

          <p className="mt-16 text-[11.5px] text-[#6E6E73]">
            Generated on {longDate(NOW)} · {brandTitle} · This is a computer-generated receipt.
          </p>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- upload report */

export function UploadReportModal({ open, onClose, patientId }) {
  const { patients, notify } = usePatientUI()
  const { addReport } = useClinical()
  const { role } = useApp()

  const [selectedId, setSelectedId] = useState(patientId ?? '')
  const [query, setQuery] = useState('')
  const [file, setFile] = useState(null)
  const [type, setType] = useState('X-ray')
  const [date, setDate] = useState(dayKey(NOW))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  const fixedPatient = patientId ? patients.find((p) => p.id === patientId) : null
  const selected = fixedPatient ?? patients.find((p) => p.id === selectedId) ?? null

  useEffect(() => {
    if (!open) return
    setSelectedId(patientId ?? '')
    setQuery('')
    setFile(null)
    setType('X-ray')
    setDate(dayKey(NOW))
    setNote('')
    setError('')
    setDragging(false)
  }, [open, patientId])

  const results = useMemo(() => {
    if (fixedPatient) return []
    const q = query.trim().toLowerCase()
    if (!q) return patients.slice(0, 6)
    const digits = q.replace(/\D/g, '')
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (digits.length >= 3 && p.mobile.replace(/\D/g, '').includes(digits))
      )
      .slice(0, 8)
  }, [patients, query, fixedPatient])

  const takeFile = (next) => {
    if (!next) return
    setFile({
      name: next.name,
      size: next.size ? `${Math.max(1, Math.round(next.size / 1024))} KB` : '640 KB',
      sample: false,
    })
    setError('')
  }

  const firstName = (selected?.name ?? 'Report').split(' ')[0]
  const fileName = file?.sample ? `${type} – ${firstName}.pdf` : file?.name

  const save = () => {
    if (!selected) {
      setError('Choose a patient first.')
      return
    }
    if (!file) {
      setError('Add a report file or use a sample file.')
      return
    }

    const parsed = new Date(`${date}T00:00:00`)
    addReport({
      patientId: selected.id,
      patientName: selected.name,
      file: fileName,
      type,
      date: Number.isNaN(parsed.getTime()) ? '11 Dec 2026' : longDate(parsed),
      size: file.size,
      note: note.trim() || `${type} uploaded at the front desk`,
      uploadedBy: role.fullName,
    })
    notify(`${type} report uploaded · the doctor has been notified`)
    onClose()
  }

  const sampleName = `${type} – ${(selected?.name ?? 'Report').split(' ')[0]}.pdf`

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload report"
      description="The file is shared with the doctor as soon as it is saved."
      width="max-w-[540px]"
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!selected}>
            Save report
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {selected && (fixedPatient || selectedId) ? (
          <div className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium">{selected.name}</p>
              <p className="mt-0.5 truncate text-[12px] text-muted">
                {selected.id} · {selected.mobile}
              </p>
            </div>
            {fixedPatient ? (
              <Pill tone="grey">This patient</Pill>
            ) : (
              <Button size="sm" variant="quiet" onClick={() => setSelectedId('')}>
                Change
              </Button>
            )}
          </div>
        ) : (
          <div>
            <Field label="Find the patient" htmlFor="report-patient">
              <div className="relative">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8A90]"
                />
                <Input
                  id="report-patient"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, mobile or patient ID"
                  className="pl-10"
                />
              </div>
            </Field>
            <div className="mt-2 max-h-[170px] overflow-y-auto scroll-thin">
              <ul className="divide-y divide-line/70">
                {results.map((patient) => (
                  <li key={patient.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(patient.id)
                        setQuery('')
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-[#F5F5F7]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium">{patient.name}</span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                          {patient.id} · {patient.mobile}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[13px] font-medium text-muted">Report file</p>
          <label
            htmlFor="report-file"
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              takeFile(e.dataTransfer.files?.[0])
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[18px] border border-dashed px-5 py-7 text-center transition-colors ${
              dragging ? 'border-ink bg-[#F5F5F7]' : 'border-[#C9C9CF] bg-white hover:bg-[#FAFAFB]'
            }`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#F1F1F4] text-[#5C5C64]">
              {file ? <FileText size={20} strokeWidth={1.5} /> : <UploadCloud size={20} strokeWidth={1.5} />}
            </span>
            <span className="mt-3 text-[13.5px] font-medium">
              {fileName ?? 'Drop a file here, or click to choose'}
            </span>
            <span className="mt-1 text-[11.5px] text-muted">
              {file ? `${file.size} · ready to upload` : 'PDF, JPG or PNG · up to 20 MB'}
            </span>
            <input
              id="report-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="sr-only"
              onChange={(e) => takeFile(e.target.files?.[0])}
            />
          </label>
          {!file ? (
            <button
              type="button"
              onClick={() => setFile({ name: sampleName, size: '640 KB', sample: true })}
              className="mt-2 text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Use a sample file instead
            </button>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-medium text-muted">Report type</p>
          <div role="group" aria-label="Report type" className="flex flex-wrap gap-2">
            {REPORT_TYPES.map((option) => {
              const active = type === option
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setType(option)}
                  className={`min-h-[38px] rounded-full px-3.5 text-[12.5px] font-medium transition-colors ${
                    active ? 'bg-ink text-white' : 'bg-[#EDEDF0] text-[#4A4A52] hover:bg-[#E4E4E8]'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>
        </div>

        <Field label="Report date" htmlFor="report-date">
          <Input id="report-date" type="date" max={dayKey(NOW)} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>

        <Field label="Note" htmlFor="report-note" hint="Optional. The doctor sees this in Needs attention.">
          <textarea
            id="report-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Post-operative review, left knee"
            className={`${inputClass} h-auto min-h-[66px] resize-none py-2.5`}
          />
        </Field>

        <div aria-live="polite" className="min-h-[16px]">
          {error ? <p className="text-[12.5px] text-[#9A2B2B]">{error}</p> : null}
        </div>
      </div>
    </Modal>
  )
}
