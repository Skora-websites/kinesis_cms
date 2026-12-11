import { createContext, useContext, useMemo, useState } from 'react'
import { clinics as initialClinics, roles } from './data'
import { NOW, appointmentList, dayKey, payments as enginePayments } from './engine'
import { DEFAULT_BRANDING, buildInitialStaff } from './admin'

const AppContext = createContext(null)

// Each role starts on the clinic it works from.
const DEFAULT_CLINIC = {
  receptionist: 'all',
  doctor: 'noida',
  physio: 'noida',
  manager: 'ghaziabad',
  owner: 'all',
}

const todayKey = dayKey(NOW)
const todaysPayments = enginePayments.filter((p) => dayKey(p.date) === todayKey)
let paymentCounter = 1000

// Seeded diary plus anything booked in this session. Overrides keep a single
// patch path whether the row came from the engine or from the front desk.
export function AppProvider({ children }) {
  const [authed, setAuthed] = useState(false)
  const [roleKey, setRoleKey] = useState('receptionist')
  const [clinicId, setClinicId] = useState('all')
  const [bookings, setBookings] = useState([])
  const [overrides, setOverrides] = useState({})
  const [extraPayments, setExtraPayments] = useState([])
  const [paymentReversals, setPaymentReversals] = useState([])
  const [clinicList, setClinicList] = useState(initialClinics)
  const [staffList, setStaffList] = useState(buildInitialStaff)
  const [reminderTiming, setReminderTiming] = useState('24')
  const [branding, setBranding] = useState(DEFAULT_BRANDING)
  const [adminEvents, setAdminEvents] = useState([])

  const diary = useMemo(
    () =>
      [...appointmentList, ...bookings].map((a) =>
        overrides[a.id] ? { ...a, ...overrides[a.id] } : a
      ),
    [bookings, overrides]
  )

  const value = useMemo(() => {
    const role = roles[roleKey]
    const clinic = clinicId === 'all' ? null : clinicList.find((c) => c.id === clinicId)

    const allToday = diary.filter((a) => a.dateKey === todayKey)
    const scoped = allToday.filter((a) => clinicId === 'all' || a.clinicId === clinicId)
    const bookingRows = bookings.map((a) =>
      overrides[a.id] ? { ...a, ...overrides[a.id] } : a
    )

    const payments = [...todaysPayments, ...extraPayments].map((payment) => {
      const reversed = paymentReversals
        .filter((row) => row.paymentId === payment.id)
        .reduce((sum, row) => sum + row.amount, 0)
      const reversedAmount = Math.min(payment.amount, reversed)
      return {
        ...payment,
        grossAmount: payment.amount,
        reversedAmount,
        reversed: reversedAmount >= payment.amount - 0.5,
        amount: Math.max(0, payment.amount - reversedAmount),
      }
    })
    const scopedPayments = payments.filter((p) => clinicId === 'all' || p.clinicId === clinicId)

    // The same patch works for a seeded row and for one booked this session.
    const patchAppointment = (id, patch) =>
      setOverrides((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))

    const bookAppointment = (row) =>
      setBookings((prev) => [
        ...prev,
        {
          ...row,
          dateKey: row.dateKey ?? dayKey(row.date ?? NOW),
          clinicId: row.clinicId ?? (clinicId === 'all' ? 'noida' : clinicId),
        },
      ])

    const logAdmin = (action, record, targetClinicId = 'all') =>
      setAdminEvents((prev) => [
        {
          id: `adm-${Date.now()}-${prev.length + 1}`,
          user: role.fullName,
          role: role.label,
          category: 'Admin',
          action,
          record,
          clinicId: targetClinicId,
          date: NOW,
        },
        ...prev,
      ])

    const saveClinic = (entry) => {
      const cleanName = entry.name.trim()
      const cleanCode = entry.code.trim().toUpperCase().slice(0, 3)
      const short = cleanName.split('–').pop().trim() || cleanName
      if (entry.id) {
        setClinicList((prev) =>
          prev.map((c) =>
            c.id === entry.id
              ? { ...c, ...entry, name: cleanName, code: cleanCode, short }
              : c
          )
        )
        logAdmin('Updated clinic details', `${cleanName} (${cleanCode})`, entry.id)
        return entry.id
      }
      const slug =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || `clinic-${clinicList.length + 1}`
      const id = clinicList.some((c) => c.id === slug) ? `${slug}-${clinicList.length + 1}` : slug
      setClinicList((prev) => [
        ...prev,
        {
          ...entry,
          id,
          name: cleanName,
          code: cleanCode,
          short,
        },
      ])
      logAdmin('Added clinic', `${cleanName} (${cleanCode})`, id)
      return id
    }

    const saveStaff = (entry) => {
      const cleanName = entry.name.trim()
      const clinicTarget = entry.clinics.length === clinicList.length ? 'all' : entry.clinics[0] ?? 'all'
      if (entry.id) {
        setStaffList((prev) =>
          prev.map((row) => (row.id === entry.id ? { ...row, ...entry, name: cleanName } : row))
        )
        logAdmin('Updated staff member', `${cleanName} · ${entry.status}`, clinicTarget)
        return entry.id
      }
      const id = `ST-${101 + staffList.length}`
      setStaffList((prev) => [{ ...entry, id, name: cleanName }, ...prev])
      logAdmin('Added staff member', `${cleanName} · ${id}`, clinicTarget)
      return id
    }

    const updateReminderTiming = (timing) => {
      setReminderTiming(timing)
      logAdmin('Updated WhatsApp reminder timing', `${timing === 'morning' ? 'Morning of visit' : `${timing} hours before`}`)
    }

    const saveBranding = (next) => {
      setBranding(next)
      logAdmin('Updated receipt & Rx branding', next.headerTitle || 'Branding')
    }

    return {
      authed,
      signIn: () => setAuthed(true),
      signOut: () => setAuthed(false),
      roles,
      role,
      roleKey,
      setRole: (key) => {
        setRoleKey(key)
        setClinicId(DEFAULT_CLINIC[key] ?? 'all')
      },
      clinics: clinicList,
      saveClinic,
      staffList,
      saveStaff,
      reminderTiming,
      setReminderTiming: updateReminderTiming,
      branding,
      saveBranding,
      adminEvents,
      clinic,
      clinicId,
      setClinicId,
      appointments: scoped,
      allAppointments: allToday,
      diary,
      overrides,
      patchAppointment,
      rescheduleAppointment: patchAppointment,
      bookings: bookingRows,
      bookAppointment,
      addAppointment: bookAppointment,
      setAppointmentStatus: (id, status) => patchAppointment(id, { status }),
      confirmAppointment: (id) => patchAppointment(id, { confirmed: true }),
      payments: scopedPayments,
      extraPayments,
      paymentReversals,
      addPayment: (row) => {
        const amount = Number(row.amount) || 0
        paymentCounter += 1
        const seq = paymentCounter
        const payment = {
          ...row,
          id: row.id ?? `PM-${Date.now()}-${seq}`,
          date: NOW,
          dateKey: todayKey,
          clinicId: row.clinicId ?? (clinicId === 'all' ? 'noida' : clinicId),
          amount,
          receiptNo:
            row.receiptNo ??
            `KP/26-27/${String(seq).padStart(4, '0')}`,
        }
        setExtraPayments((prev) => [payment, ...prev])
        return payment
      },
      reversePayment: (payment, reason) => {
        if (!payment || !String(reason ?? '').trim()) return null
        const row = {
          id: `RV-${Date.now()}`,
          paymentId: payment.id,
          patientId: payment.patientId,
          patientName: payment.patientName,
          amount: payment.grossAmount ?? payment.amount,
          mode: payment.mode,
          clinicId: payment.clinicId,
          reason: String(reason).trim(),
          actor: role.fullName,
          date: NOW,
          dateKey: todayKey,
        }
        setPaymentReversals((prev) => [...prev, row])
        return row
      },
    }
  }, [
    authed,
    roleKey,
    clinicId,
    diary,
    bookings,
    overrides,
    extraPayments,
    paymentReversals,
    clinicList,
    staffList,
    reminderTiming,
    branding,
    adminEvents,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
