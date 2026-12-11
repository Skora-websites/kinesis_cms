import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Check, ChevronRight, Search, UserPlus } from 'lucide-react'
import { NOW, duplicatePairs as seededPairs, patients as enginePatients } from './engine'
import { clinics } from './data'
import { Button, Drawer, Field, Input, Modal, Select, inputClass } from '../components/ui'

const PatientUIContext = createContext(null)

const digits = (value) => (value || '').replace(/\D/g, '').slice(-10)

const ageFrom = (dob) => {
  if (!dob) return null
  const birth = new Date(`${dob}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return null
  let age = NOW.getFullYear() - birth.getFullYear()
  const beforeBirthday =
    NOW.getMonth() < birth.getMonth() ||
    (NOW.getMonth() === birth.getMonth() && NOW.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age >= 0 && age < 120 ? age : null
}

const pairKey = (primaryId, duplicateId) => `${primaryId}:${duplicateId}`

export function PatientUIProvider({ children }) {
  const navigate = useNavigate()
  const [added, setAdded] = useState([])
  const [merged, setMerged] = useState({})
  const [dismissed, setDismissed] = useState([])
  const [consentOverrides, setConsentOverrides] = useState({})
  const [searchOpen, setSearchOpen] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const patients = useMemo(
    () =>
      [...added, ...enginePatients]
        .filter((p) => !merged[p.id])
        .map((p) =>
          consentOverrides[p.id] == null ? p : { ...p, consent: consentOverrides[p.id] }
        ),
    [added, merged, consentOverrides]
  )

  const duplicates = useMemo(
    () =>
      seededPairs
        .filter(
          (pair) =>
            !merged[pair.duplicateId] &&
            !merged[pair.primaryId] &&
            !dismissed.includes(pairKey(pair.primaryId, pair.duplicateId))
        )
        .map((pair) => ({
          ...pair,
          primary: patients.find((p) => p.id === pair.primaryId),
          duplicate: patients.find((p) => p.id === pair.duplicateId),
        }))
        .filter((pair) => pair.primary && pair.duplicate),
    [patients, merged, dismissed]
  )

  const notify = useCallback((message) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const openPatient = useCallback(
    (id) => {
      setSearchOpen(false)
      navigate(`/patients/${id}`)
    },
    [navigate]
  )

  const openDuplicate = useCallback(
    (primaryId, duplicateId) => {
      navigate(`/duplicates/${primaryId}/${duplicateId}`)
    },
    [navigate]
  )

  const aliasesFor = useCallback(
    (id) => {
      const set = new Set([id])
      for (const [duplicateId, primaryId] of Object.entries(merged)) {
        if (primaryId === id) set.add(duplicateId)
      }
      return set
    },
    [merged]
  )

  const mergePatients = useCallback(
    (primaryId, duplicateId) => {
      setMerged((prev) => ({ ...prev, [duplicateId]: primaryId }))
      notify('Records merged into one profile')
    },
    [notify]
  )

  const dismissDuplicate = useCallback(
    (primaryId, duplicateId) => {
      setDismissed((prev) => [...prev, pairKey(primaryId, duplicateId)])
      notify('Marked as different people')
    },
    [notify]
  )

  const setConsent = useCallback(
    (id, value) => {
      setConsentOverrides((prev) => ({ ...prev, [id]: value }))
      notify(value ? 'WhatsApp consent recorded' : 'Patient opted out of WhatsApp')
    },
    [notify]
  )

  const registerPatient = useCallback(
    (data, duplicateOf) => {
      const id = `KP-${1101 + added.length}`
      const clinic = clinics.find((c) => c.id === data.clinicId) ?? clinics[0]
      const clean = data.mobile.replace(/\D/g, '')
      const patient = {
        id,
        name: data.name.trim(),
        mobile: `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`,
        firstVisitClinic: clinic.id,
        firstVisitClinicName: clinic.name,
        registeredAt: NOW,
        consent: data.consent,
        dob: data.dob,
        gender: data.gender,
        address: data.address,
        possibleDuplicateOf: duplicateOf ?? null,
        isNew: true,
      }
      setAdded((prev) => [patient, ...prev])
      notify(`${patient.name} registered · ${patient.id}`)
      return patient
    },
    [added.length, notify]
  )

  const value = useMemo(
    () => ({
      patients,
      openPatient,
      openDuplicate,
      openSearch: () => setSearchOpen(true),
      closeSearch: () => setSearchOpen(false),
      openRegister: () => setRegisterOpen(true),
      closeRegister: () => setRegisterOpen(false),
      registerPatient,
      duplicates,
      mergePatients,
      dismissDuplicate,
      aliasesFor,
      setConsent,
      notify,
      toast,
    }),
    [
      patients,
      openPatient,
      openDuplicate,
      registerPatient,
      duplicates,
      mergePatients,
      dismissDuplicate,
      aliasesFor,
      setConsent,
      notify,
      toast,
    ]
  )

  return (
    <PatientUIContext.Provider value={value}>
      {children}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <RegisterDrawer open={registerOpen} onClose={() => setRegisterOpen(false)} />
      <Toast toast={toast} />
    </PatientUIContext.Provider>
  )
}

export function usePatientUI() {
  const ctx = useContext(PatientUIContext)
  if (!ctx) throw new Error('usePatientUI must be used inside PatientUIProvider')
  return ctx
}

export { ageFrom }

/* ---------------------------------------------------------------- search */

function SearchModal({ open, onClose }) {
  const { patients, openPatient, openRegister } = usePatientUI()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 1) return patients.slice(0, 6)
    const qDigits = q.replace(/\D/g, '')
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && p.mobile.replace(/\D/g, '').includes(qDigits))
      )
      .slice(0, 8)
  }, [patients, query])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Find a patient"
      description="Search by name, mobile number or patient ID. One record works at every clinic."
      width="max-w-[560px]"
    >
      <div className="relative">
        <Search
          size={16}
          strokeWidth={1.5}
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8A90]"
        />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Meera, 9891…, KP-1004"
          className="pl-10"
          aria-label="Search patients"
        />
      </div>

      <div className="mt-3 max-h-[46vh] overflow-y-auto scroll-thin">
        {results.length ? (
          <ul className="divide-y divide-line/70">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => openPatient(p.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-[#F5F5F7]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium">{p.name}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted">
                      {p.id} · {p.mobile} · {p.firstVisitClinicName.replace('Clinic ', '')}
                    </span>
                  </span>
                  <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-[#A0A0A6]" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-4 py-8 text-center">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#F1F1F4] text-[#8A8A90]">
              <UserPlus size={18} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="text-[14px] font-medium">No patient matches “{query}”</p>
            <p className="mt-1 text-[12.5px] text-muted">Check the number, or register a new patient.</p>
            <Button variant="secondary" className="mt-4" onClick={openRegister}>
              Register patient
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------- register */

const EMPTY_FORM = {
  name: '',
  mobile: '',
  dob: '',
  gender: 'Female',
  address: '',
  clinicId: clinics[0].id,
  consent: true,
}

function RegisterDrawer({ open, onClose }) {
  const { patients, registerPatient, openPatient, closeRegister } = usePatientUI()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) {
      setForm(EMPTY_FORM)
      setErrors({})
    }
  }, [open])

  const entered = digits(form.mobile)
  const duplicate = useMemo(
    () => (entered.length === 10 ? patients.find((p) => digits(p.mobile) === entered) : null),
    [patients, entered]
  )
  const age = ageFrom(form.dob)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const save = (flagDuplicate = false) => {
    const nextErrors = {}
    if (!form.name.trim()) nextErrors.name = 'Enter the patient’s name.'
    if (entered.length !== 10) nextErrors.mobile = 'Enter a 10-digit mobile number.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    registerPatient({ ...form, mobile: entered }, flagDuplicate ? duplicate?.id : null)
    closeRegister()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Register patient"
      description="One record, found at every Kinesis clinic."
      footer={
        duplicate ? (
          <div className="flex justify-end">
            <Button onClick={onClose}>Cancel</Button>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={() => save(false)}>
              Save patient
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4">
        <Field label="Full name" htmlFor="reg-name">
          <Input
            id="reg-name"
            value={form.name}
            onChange={set('name')}
            placeholder="e.g. Meera Iyer"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        {errors.name ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.name}</p> : null}

        <Field label="Mobile number" htmlFor="reg-mobile" hint="Used to find the patient at any clinic.">
          <div className="flex items-center gap-2">
            <span className="flex h-11 shrink-0 items-center rounded-[14px] border border-line bg-[#F5F5F7] px-3 text-[14px] text-muted">
              +91
            </span>
            <Input
              id="reg-mobile"
              inputMode="numeric"
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value.replace(/[^\d\s]/g, '') }))}
              placeholder="98100 00000"
              aria-invalid={Boolean(errors.mobile)}
            />
          </div>
        </Field>
        {errors.mobile ? <p className="-mt-2 text-[12px] text-[#9A2B2B]">{errors.mobile}</p> : null}

        {duplicate ? (
          <div className="rounded-[16px] border border-[#E9CFA0] bg-[#FDF5E6] p-4">
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-[#7A4E0B]">
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                This number belongs to <span className="font-semibold">{duplicate.name}</span> ({duplicate.id}).
                Open their profile?
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2 pl-6">
              <Button variant="primary" size="sm" onClick={() => openPatient(duplicate.id)}>
                Open profile
              </Button>
              <Button size="sm" onClick={() => save(true)}>
                Register anyway (flag as possible duplicate)
              </Button>
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date of birth" htmlFor="reg-dob" hint={age != null ? `${age} years old` : ' '}>
            <Input id="reg-dob" type="date" max="2026-12-11" value={form.dob} onChange={set('dob')} />
          </Field>
          <Field label="Gender" htmlFor="reg-gender">
            <Select id="reg-gender" value={form.gender} onChange={set('gender')}>
              {['Female', 'Male', 'Other', 'Prefer not to say'].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Address" htmlFor="reg-address">
          <textarea
            id="reg-address"
            rows={2}
            value={form.address}
            onChange={set('address')}
            placeholder="House, street, area, city"
            className={`${inputClass} h-auto min-h-[66px] resize-none py-2.5`}
          />
        </Field>

        <Field label="First visit clinic" htmlFor="reg-clinic">
          <Select id="reg-clinic" value={form.clinicId} onChange={set('clinicId')}>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>

        <div className="rounded-[16px] border border-line bg-white p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-medium">WhatsApp consent</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Appointment confirmations and reminders only. The patient can stop these at any time.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.consent}
              aria-label="WhatsApp consent"
              onClick={() => setForm((f) => ({ ...f, consent: !f.consent }))}
              className={`relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                form.consent ? 'bg-ink' : 'bg-[#D8D8DE]'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white transition-transform ${
                  form.consent ? 'translate-x-[20px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            {form.consent ? 'Consent recorded on 11 Dec 2026, 11:30.' : 'No WhatsApp messages will be sent.'}
          </p>
        </div>
      </div>
    </Drawer>
  )
}

/* ----------------------------------------------------------------- toast */

function Toast({ toast }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 sm:bottom-8"
    >
      {toast ? (
        <div className="flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-[13px] font-medium text-white shadow-[0_18px_40px_-18px_rgba(16,16,20,0.6)]">
          <Check size={15} strokeWidth={2} aria-hidden="true" />
          {toast.message}
        </div>
      ) : null}
    </div>
  )
}
