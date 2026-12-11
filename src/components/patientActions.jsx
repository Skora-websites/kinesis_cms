import { useEffect, useState } from 'react'
import { usePatientUI } from '../lib/patientUI'
import { appointmentTypes, staff } from '../lib/engine'
import { Button, Field, Input, Modal, Select } from './ui'

const CLINIC_LABEL = { noida: 'Clinic A – Noida', ghaziabad: 'Clinic B – Ghaziabad', delhi: 'Clinic C – Delhi' }

export function NewAppointmentModal({ open, onClose, clinicId = 'all', defaultPatientId, onSave }) {
  const { patients } = usePatientUI()
  const [patientId, setPatientId] = useState(defaultPatientId ?? patients[0]?.id)
  const [type, setType] = useState('Physiotherapy')
  const [time, setTime] = useState('17:00')
  const [clinic, setClinic] = useState(clinicId === 'all' ? 'noida' : clinicId)
  const [practitioner, setPractitioner] = useState('')

  useEffect(() => {
    if (open) {
      setPatientId(defaultPatientId ?? patients[0]?.id)
      setClinic(clinicId === 'all' ? 'noida' : clinicId)
      setPractitioner('')
    }
  }, [open, defaultPatientId, clinicId, patients])

  const options = [...staff[clinic].doctors, ...staff[clinic].therapists]
  const chosen = practitioner && options.includes(practitioner) ? practitioner : options[0]
  const patient = patients.find((p) => p.id === patientId) ?? patients[0]
  const [hour, minute] = time.split(':').map(Number)

  const save = () => {
    if (!patient) return
    onSave({
      id: `AP-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.name,
      mobile: patient.mobile,
      clinicId: clinic,
      type,
      practitioner: chosen,
      time,
      hour,
      date: new Date(2026, 11, 11, hour, minute),
      status: 'Booked',
      confirmed: false,
      amount: 0,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New appointment"
      description="The patient gets a WhatsApp confirmation once the number is confirmed."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>
            Book appointment
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Patient" htmlFor="appt-patient">
          <Select id="appt-patient" value={patient?.id ?? ''} onChange={(e) => setPatientId(e.target.value)}>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.id}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Visit type" htmlFor="appt-type">
            <Select id="appt-type" value={type} onChange={(e) => setType(e.target.value)}>
              {appointmentTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Time" htmlFor="appt-time">
            <Select id="appt-time" value={time} onChange={(e) => setTime(e.target.value)}>
              {['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
        </div>

        {clinicId === 'all' ? (
          <Field label="Clinic" htmlFor="appt-clinic">
            <Select
              id="appt-clinic"
              value={clinic}
              onChange={(e) => {
                setClinic(e.target.value)
                setPractitioner('')
              }}
            >
              {Object.entries(CLINIC_LABEL).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <Field label="Practitioner" htmlFor="appt-practitioner">
          <Select id="appt-practitioner" value={chosen} onChange={(e) => setPractitioner(e.target.value)}>
            {options.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  )
}

export function RecordPaymentModal({ open, onClose, options = [], defaultPatientId, onSave }) {
  const [patientId, setPatientId] = useState(defaultPatientId ?? options[0]?.id ?? '')
  const [amount, setAmount] = useState('800')
  const [mode, setMode] = useState('UPI')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setPatientId(defaultPatientId ?? options[0]?.id ?? '')
      setAmount('800')
      setError('')
    }
  }, [open, defaultPatientId, options])

  const selected = options.find((o) => o.id === patientId) ?? options[0]

  const save = () => {
    if (!selected) {
      setError('Choose a patient.')
      return
    }
    const value = Number(amount)
    if (!value || value <= 0) {
      setError('Enter an amount above zero.')
      return
    }
    onSave({
      patientId: selected.id,
      patientName: selected.name,
      amount: value,
      mode,
      clinicId: selected.clinicId,
    })
    setError('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description="A receipt is created for every payment."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>
            Save payment
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Patient" htmlFor="pay-patient">
          <Select id="pay-patient" value={selected?.id ?? ''} onChange={(e) => setPatientId(e.target.value)}>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
                {option.meta ? ` · ${option.meta}` : ''}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (₹)" htmlFor="pay-amount">
            <Input
              id="pay-amount"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
            />
          </Field>
          <Field label="Mode" htmlFor="pay-mode">
            <Select id="pay-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              {['UPI', 'Card', 'Cash'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div aria-live="polite" className="min-h-[16px]">
          {error ? <p className="text-[12.5px] text-[#9A2B2B]">{error}</p> : null}
        </div>
      </div>
    </Modal>
  )
}
