import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useApp } from './AppContext'
import {
  PERIODS,
  getOutstanding,
  getScope,
  periodRange,
  previousSeries,
  series,
  summarise,
} from './analytics'
import { clinics } from './data'

const FilterContext = createContext(null)

// Roles that only work from one clinic.
const CLINIC_LOCKED = ['doctor', 'physio', 'manager']
const ROLE_CLINIC = { doctor: 'noida', physio: 'noida', manager: 'ghaziabad' }

export function FilterProvider({ children }) {
  const { role, clinicId: sessionClinic, clinics: appClinics } = useApp()
  const activeClinics = appClinics ?? clinics
  const locked = CLINIC_LOCKED.includes(role.key)

  const defaultClinic = locked
    ? sessionClinic !== 'all'
      ? sessionClinic
      : ROLE_CLINIC[role.key]
    : 'all'

  const [clinicId, setClinicId] = useState(defaultClinic)
  const [period, setPeriod] = useState('month')
  const [custom, setCustom] = useState({ from: '2026-10-01', to: '2026-12-11' })

  useEffect(() => {
    setClinicId(defaultClinic)
  }, [defaultClinic])

  const value = useMemo(() => {
    const activeClinicId = locked ? defaultClinic : clinicId
    const range = periodRange(period, custom)
    const scope = getScope({ clinicId: activeClinicId, from: range.from, to: range.to })
    const previousScope = getScope({ clinicId: activeClinicId, from: range.prevFrom, to: range.prevTo })
    const summary = summarise(scope, previousScope)
    const outstanding = getOutstanding(activeClinicId)

    return {
      clinicId: activeClinicId,
      setClinicId,
      locked,
      clinics: activeClinics,
      clinic: activeClinics.find((c) => c.id === activeClinicId) ?? null,
      period,
      setPeriod,
      custom,
      setCustom,
      range,
      scope,
      previousScope,
      summary,
      outstanding,
      periods: PERIODS,
      buildSeries: (metric, bucket = range.bucket) => series(scope, metric, bucket),
      buildComparison: (metric, bucket = range.bucket) =>
        previousSeries(range, activeClinicId, metric, bucket),
    }
  }, [clinicId, period, custom, locked, defaultClinic, activeClinics])

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
}

export function useDashboardFilters() {
  const ctx = useContext(FilterContext)
  if (!ctx) throw new Error('useDashboardFilters must be used inside FilterProvider')
  return ctx
}
