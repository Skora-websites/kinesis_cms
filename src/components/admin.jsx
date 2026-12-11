import { useEffect, useState } from 'react'
import { Check, CheckCheck, Minus } from 'lucide-react'
import { ROLE_MODULES, ROLE_OPTIONS } from '../lib/admin'
import { Button, Card, Drawer, Field, Input, Pill, Select } from './ui'

/* ----------------------------------------------------------- Clinic drawer */

const EMPTY_CLINIC = {
  id: null,
  name: '',
  code: '',
  address: '',
  phone: '',
  workingHours: 'Mon–Sat · 09:00–20:00',
}

export function ClinicDrawer({ open, clinic, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_CLINIC)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setForm(clinic ? { ...EMPTY_CLINIC, ...clinic } : EMPTY_CLINIC)
    setErrors({})
  }, [open, clinic])

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Enter a clinic name.'
    if (form.code.trim().length < 2) next.code = 'Enter a 2–3 letter code.'
    if (!form.address.trim()) next.address = 'Enter the clinic address.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSave(form)
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={clinic ? 'Edit clinic' : 'Add clinic'}
      description="Clinics appear across appointments, billing, dashboards and patient records."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="clinic-form" variant="primary">
            {clinic ? 'Save changes' : 'Add clinic'}
          </Button>
        </div>
      }
    >
      <form id="clinic-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Clinic name" htmlFor="clinic-name">
          <Input
            id="clinic-name"
            value={form.name}
            onChange={set('name')}
            placeholder="e.g. Clinic D – Gurugram"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        {errors.name ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.name}</p> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="clinic-code" hint="2–3 letters shown in tables">
            <Input
              id="clinic-code"
              maxLength={3}
              value={form.code}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))
              }
              placeholder="e.g. GG"
              aria-invalid={Boolean(errors.code)}
            />
          </Field>
          <Field label="Phone" htmlFor="clinic-phone">
            <Input
              id="clinic-phone"
              value={form.phone}
              onChange={set('phone')}
              placeholder="+91 124 410 0000"
            />
          </Field>
        </div>
        {errors.code ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.code}</p> : null}

        <Field label="Address" htmlFor="clinic-address">
          <Input
            id="clinic-address"
            value={form.address}
            onChange={set('address')}
            placeholder="Sector, city"
            aria-invalid={Boolean(errors.address)}
          />
        </Field>
        {errors.address ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.address}</p> : null}

        <Field label="Working hours" htmlFor="clinic-hours">
          <Input
            id="clinic-hours"
            value={form.workingHours}
            onChange={set('workingHours')}
            placeholder="Mon–Sat · 09:00–20:00"
          />
        </Field>
      </form>
    </Drawer>
  )
}

/* ------------------------------------------------------------ Staff drawer */

const EMPTY_STAFF = {
  id: null,
  name: '',
  roleKey: 'physio',
  clinics: ['noida'],
  phone: '',
  status: 'Active',
}

export function StaffDrawer({ open, member, clinics, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_STAFF)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setForm(
      member
        ? { ...EMPTY_STAFF, ...member }
        : { ...EMPTY_STAFF, clinics: clinics[0] ? [clinics[0].id] : [] }
    )
    setErrors({})
  }, [open, member, clinics])

  const toggleClinic = (id) => {
    setForm((prev) => {
      const has = prev.clinics.includes(id)
      const next = has ? prev.clinics.filter((c) => c !== id) : [...prev.clinics, id]
      return { ...prev, clinics: next }
    })
    setErrors((prev) => ({ ...prev, clinics: '' }))
  }

  const selectAllClinics = () => {
    setForm((prev) => ({ ...prev, clinics: clinics.map((c) => c.id) }))
    setErrors((prev) => ({ ...prev, clinics: '' }))
  }

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Enter the staff member’s name.'
    if (!form.clinics.length) next.clinics = 'Select at least one clinic.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSave(form)
  }

  const allSelected = clinics.length > 0 && form.clinics.length === clinics.length

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={member ? 'Edit staff member' : 'Add staff member'}
      description="Role controls what screens they can open; clinics control whose records they see."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="staff-form" variant="primary">
            {member ? 'Save changes' : 'Add staff'}
          </Button>
        </div>
      }
    >
      <form id="staff-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="staff-name">
          <Input
            id="staff-name"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Dr. Kavita Rao"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        {errors.name ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.name}</p> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" htmlFor="staff-role">
            <Select
              id="staff-role"
              value={form.roleKey}
              onChange={(e) => setForm((prev) => ({ ...prev, roleKey: e.target.value }))}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Phone" htmlFor="staff-phone">
            <Input
              id="staff-phone"
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              placeholder="+91 98100 00000"
            />
          </Field>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-muted">Clinics</p>
            <button
              type="button"
              onClick={selectAllClinics}
              className="text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              {allSelected ? 'All clinics selected' : 'Select all clinics'}
            </button>
          </div>
          <div className="mt-2 space-y-2">
            {clinics.map((c) => {
              const active = form.clinics.includes(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => toggleClinic(c.id)}
                  className={[
                    'flex w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-left transition-colors',
                    active
                      ? 'border-[#0B7A55] bg-[#F2FAF6]'
                      : 'border-line bg-white hover:border-[#D9D9DE]',
                  ].join(' ')}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{c.name}</span>
                    <span className="block truncate text-[11.5px] text-muted">{c.address}</span>
                  </span>
                  <span
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                      active
                        ? 'border-[#0B7A55] bg-[#0B7A55] text-white'
                        : 'border-[#D0D0D6] bg-white text-transparent',
                    ].join(' ')}
                  >
                    <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                </button>
              )
            })}
          </div>
          {errors.clinics ? <p className="mt-1.5 text-[12px] text-[#9A2B2B]">{errors.clinics}</p> : null}
        </div>

        <div className="rounded-[16px] border border-line bg-white p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-medium">Account active</p>
              <p className="mt-0.5 text-[12px] text-muted">
                Inactive staff stay on old records but cannot sign in.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.status === 'Active'}
              aria-label="Account active"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  status: prev.status === 'Active' ? 'Inactive' : 'Active',
                }))
              }
              className={`relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                form.status === 'Active' ? 'bg-ink' : 'bg-[#D8D8DE]'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white transition-transform ${
                  form.status === 'Active' ? 'translate-x-[20px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  )
}

/* -------------------------------------------------- Role permissions matrix */

export function RoleMatrix() {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-1 px-5 pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">What each role can see</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Read-only access matrix enforced across every screen.
          </p>
        </div>
        <Pill tone="grey">Read-only</Pill>
      </div>

      <div className="w-full overflow-x-auto scroll-thin">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-5 py-3 text-[12px] font-medium text-muted sm:px-6">
                Module
              </th>
              {ROLE_OPTIONS.map((role) => (
                <th
                  key={role.value}
                  scope="col"
                  className="px-3 py-3 text-center text-[12px] font-medium text-muted"
                >
                  {role.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_MODULES.map((row) => (
              <tr
                key={row.module}
                className="border-b border-line/70 transition-colors last:border-0 hover:bg-white/60"
              >
                <td className="px-5 py-3 text-[13.5px] font-medium sm:px-6">{row.module}</td>
                {ROLE_OPTIONS.map((role) => {
                  const allowed = Boolean(row.access[role.value])
                  return (
                    <td key={role.value} className="px-3 py-3 text-center">
                      {allowed ? (
                        <span
                          aria-label={`${role.label}: allowed`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#E4F3EA] text-[#186B45]"
                        >
                          <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          aria-label={`${role.label}: not allowed`}
                          className="inline-flex h-6 w-6 items-center justify-center text-[#B8B8C0]"
                        >
                          <Minus size={14} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/* ----------------------------------------------------- WhatsApp template UI */

export function TemplateBubbleCard({ template }) {
  const approved = template.approval === 'Approved'
  return (
    <Card className="flex flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{template.name}</h3>
            <p className="mt-0.5 text-[12px] text-muted">{template.trigger}</p>
          </div>
          <Pill tone={approved ? 'green' : 'amber'} dot className="shrink-0">
            {template.approval}
          </Pill>
        </div>

        <div className="mt-4 rounded-[18px] bg-[#F3F4F2] p-3.5">
          <div className="max-w-[94%] rounded-[14px] rounded-tl-[4px] border border-[#CFE7D6] bg-[#E7F6EC] px-3.5 py-2.5 shadow-[0_1px_2px_rgba(16,16,20,0.04)]">
            <p className="text-[12.5px] leading-relaxed text-[#14261C]">{template.preview}</p>
            <div className="mt-1.5 flex items-center justify-end gap-1 text-[10.5px] text-[#5B7565]">
              <span>11:30</span>
              <CheckCheck size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#2A5BB5]" />
            </div>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11.5px] text-muted">
        Template ID: <code className="rounded bg-[#F1F1F4] px-1.5 py-0.5">{template.templateCode}</code>
      </p>
    </Card>
  )
}
