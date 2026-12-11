import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { useApp } from './lib/AppContext'
import { FilterProvider } from './lib/filters'
import Login from './screens/Login'
import ReceptionistToday from './screens/ReceptionistToday'
import DoctorToday from './screens/DoctorToday'
import Consultation from './screens/Consultation'
import PhysioToday from './screens/PhysioToday'
import Session from './screens/Session'
import PatientProfile from './screens/PatientProfile'
import Appointments from './screens/Appointments'
import Billing from './screens/Billing'
import ManagerDashboard from './screens/ManagerDashboard'
import OwnerDashboard from './screens/OwnerDashboard'
import Reports from './screens/Reports'
import Admin from './screens/Admin'
import DuplicateReview from './screens/DuplicateReview'
import ComingNext from './screens/ComingNext'
import NoAccess from './screens/NoAccess'
import ComponentLibrary from './screens/ComponentLibrary'

function RequireRole({ allow, children }) {
  const { roleKey } = useApp()
  return allow.includes(roleKey) ? children : <NoAccess />
}

export default function App() {
  const { authed, role } = useApp()
  const location = useLocation()

  // The chart library is a review page and stays reachable without signing in.
  const isLibrary = location.pathname === '/components'
  if (!authed && !isLibrary) return <Login />

  const home =
    role.key === 'receptionist' ? (
      <ReceptionistToday />
    ) : role.key === 'doctor' ? (
      <DoctorToday />
    ) : role.key === 'physio' ? (
      <PhysioToday />
    ) : role.key === 'manager' ? (
      <ManagerDashboard />
    ) : (
      <OwnerDashboard />
    )

  return (
    <AppShell>
      <FilterProvider>
        <Routes>
          <Route path="/" element={home} />
          <Route path="/appointments" element={<Appointments />} />
          <Route
            path="/billing"
            element={
              <RequireRole allow={['receptionist', 'manager', 'owner']}>
                <Billing />
              </RequireRole>
            }
          />
          <Route
            path="/reports"
            element={
              <RequireRole allow={['manager', 'owner']}>
                <Reports />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/clinics"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/staff"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/whatsapp"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/activity"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireRole allow={['owner']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route
            path="/consult/:appointmentId"
            element={
              <RequireRole allow={['doctor']}>
                <Consultation />
              </RequireRole>
            }
          />
          <Route
            path="/session/:appointmentId"
            element={
              <RequireRole allow={['physio']}>
                <Session />
              </RequireRole>
            }
          />
          <Route path="/patients/:id" element={<PatientProfile />} />
          <Route
            path="/duplicates/:primaryId/:duplicateId"
            element={
              <RequireRole allow={['receptionist', 'manager', 'owner']}>
                <DuplicateReview />
              </RequireRole>
            }
          />
          <Route path="/components" element={<ComponentLibrary />} />
          <Route path="/:section" element={<ComingNext />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </FilterProvider>
    </AppShell>
  )
}
