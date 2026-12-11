import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { NOW, appointmentList, dayKey, prescriptions, staff } from './engine'

export const DOCTOR = { name: 'Dr. Arjun Mehta', clinicId: 'noida' }

export const FREQUENCIES = ['Daily', '3× week', '2× week', 'Weekly']

export const THERAPIES = [
  'Manual therapy',
  'Exercise therapy',
  'Ultrasound',
  'TENS',
  'Dry needling',
  'Gait training',
  'Posture correction',
]

const todayKey = dayKey(NOW)

const doctorToday = appointmentList
  .filter(
    (a) =>
      a.dateKey === todayKey &&
      a.clinicId === DOCTOR.clinicId &&
      a.practitioner === DOCTOR.name &&
      a.type !== 'Physiotherapy' &&
      !['Cancelled', 'No-show'].includes(a.status)
  )
  .sort((a, b) => a.date - b.date)

export const doctorAppointments = doctorToday

export function nextVersionFor(patientId, signed = []) {
  const base = prescriptions.some((rx) => rx.patientId === patientId) ? 1 : 0
  const top = signed
    .filter((rx) => rx.patientId === patientId)
    .reduce((max, rx) => Math.max(max, rx.version), base)
  return top + 1
}

export function makeDraft(appt, version) {
  return {
    appointmentId: appt.id,
    patientId: appt.patientId,
    patientName: appt.patientName,
    clinicId: appt.clinicId,
    version,
    fields: {
      complaints: '',
      findings: '',
      assessment: appt.diagnosis ?? '',
      recommendations: '',
    },
    plan: {
      sessions: 8,
      frequency: '3× week',
      therapies: ['Manual therapy', 'Exercise therapy'],
      precautions: '',
      notes: '',
      therapist: staff[appt.clinicId]?.therapists?.[0] ?? '',
    },
    savedAt: null,
  }
}

function seedDrafts() {
  const rows = doctorToday
    .filter((a) => ['Completed', 'Checked in'].includes(a.status))
    .slice(0, 2)
  const map = {}
  for (const appt of rows) map[appt.id] = makeDraft(appt, nextVersionFor(appt.patientId))
  return map
}

function seedReports() {
  const files = [
    { file: 'MRI – right knee.pdf', type: 'MRI', date: '2 Nov 2026', size: '1.8 MB' },
    { file: 'Blood test – full panel.pdf', type: 'Blood test', date: '14 Oct 2026', size: '420 KB' },
  ]
  return doctorToday.slice(0, 2).map((appt, i) => ({
    id: `RPT-${appt.id}`,
    patientId: appt.patientId,
    patientName: appt.patientName,
    appointmentId: appt.id,
    file: files[i]?.file ?? 'Report.pdf',
    type: files[i]?.type ?? 'Other',
    date: files[i]?.date ?? '11 Dec 2026',
    size: files[i]?.size ?? '640 KB',
    note: i === 0 ? 'Uploaded by front desk' : 'Uploaded by the patient on WhatsApp',
    at: NOW,
    read: false,
  }))
}

const ClinicalContext = createContext(null)

export function ClinicalProvider({ children }) {
  const [drafts, setDrafts] = useState(seedDrafts)
  const [signed, setSigned] = useState([])
  const [reports, setReports] = useState(seedReports)
  const [sessionLog, setSessionLog] = useState([])

  const saveDraft = useCallback((draft) => {
    setDrafts((prev) => ({ ...prev, [draft.appointmentId]: { ...draft, savedAt: NOW } }))
  }, [])

  const clearDraft = useCallback((appointmentId) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[appointmentId]
      return next
    })
  }, [])

  const signPrescription = useCallback(
    (rx) => {
      setSigned((prev) => [
        ...prev.filter((row) => !(row.appointmentId === rx.appointmentId && row.version === rx.version)),
        { ...rx, date: NOW, signedAt: NOW },
      ])
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[rx.appointmentId]
        return next
      })
    },
    []
  )

  const markReportRead = useCallback((id) => {
    setReports((prev) => prev.map((row) => (row.id === id ? { ...row, read: true } : row)))
  }, [])

  const addReport = useCallback((report) => {
    const row = {
      id: `RPT-${Date.now()}`,
      at: NOW,
      read: false,
      ...report,
    }
    setReports((prev) => [row, ...prev])
    return row
  }, [])

  const saveSession = useCallback((session) => {
    setSessionLog((prev) => [...prev, { ...session, status: 'Completed' }])
  }, [])

  const value = useMemo(() => {
    const signedFor = (patientId) =>
      signed.filter((rx) => rx.patientId === patientId).sort((a, b) => b.version - a.version)

    const signedForAppointment = (appointmentId) =>
      signed
        .filter((rx) => rx.appointmentId === appointmentId)
        .sort((a, b) => b.version - a.version)[0] ?? null

    return {
      doctor: DOCTOR,
      drafts,
      signed,
      reports,
      draftFor: (appointmentId) => drafts[appointmentId] ?? null,
      draftList: Object.values(drafts),
      saveDraft,
      clearDraft,
      signPrescription,
      signedFor,
      signedForAppointment,
      markReportRead,
      addReport,
      sessions: sessionLog,
      saveSession,
      sessionsForPatient: (patientId) => sessionLog.filter((s) => s.patientId === patientId),
      sessionsForTherapist: (therapist) =>
        sessionLog.filter((s) => s.therapist === therapist),
      nextVersion: (patientId) => nextVersionFor(patientId, signed),
      physioList: (therapist) => signed.filter((rx) => rx.therapist === therapist),
    }
  }, [
    drafts,
    signed,
    reports,
    sessionLog,
    saveDraft,
    clearDraft,
    signPrescription,
    markReportRead,
    addReport,
    saveSession,
  ])

  return <ClinicalContext.Provider value={value}>{children}</ClinicalContext.Provider>
}

export function useClinical() {
  const ctx = useContext(ClinicalContext)
  if (!ctx) throw new Error('useClinical must be used inside ClinicalProvider')
  return ctx
}
