import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  Home,
  LogOut,
  Search,
  Settings2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { longDate, notifications } from '../lib/data'
import { usePatientUI } from '../lib/patientUI'
import { Button, Card, Drawer } from './ui'
import { UploadReportModal } from './billing'

function greeting(date) {
  const h = date.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function useDismiss(onDismiss) {
  const ref = useRef(null)
  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onDismiss()
    }
    const onKey = (e) => {
      if (e.key === 'Escape') onDismiss()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onDismiss])
  return ref
}

function Tooltip({ label }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-40 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  )
}

function Wordmark({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-ink text-white">
        <span className="dot-num text-[17px] leading-none">K</span>
      </span>
      {compact ? null : (
        <span className="text-[14px] font-semibold tracking-[-0.01em]">Kinesis Physiocare</span>
      )}
    </div>
  )
}

export default function AppShell({ children }) {
  const {
    role,
    roles,
    roleKey,
    setRole,
    clinic,
    clinicId,
    setClinicId,
    clinics,
    signOut,
  } = useApp()
  const navigate = useNavigate()

  const [userOpen, setUserOpen] = useState(false)
  const [clinicOpen, setClinicOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [readAll, setReadAll] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const { openSearch } = usePatientUI()

  const today = useMemo(() => new Date(), [])
  const dateLabel = longDate(today)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSearch])

  const userRef = useDismiss(() => setUserOpen(false))
  const clinicRef = useDismiss(() => setClinicOpen(false))

  const clinicLocked = ['doctor', 'physio', 'manager'].includes(roleKey)
  const clinicLabel = clinic ? clinic.name : 'All clinics'

  const railItems = [{ key: 'home', label: 'Home', icon: Home, path: '/' }, ...role.nav]
  const hasSettings = role.nav.some((n) => n.path === '/settings')
  const railUtility =
    roleKey === 'owner' && !hasSettings
      ? [{ key: 'settings', label: 'Settings', icon: Settings2, path: '/settings' }]
      : []
  const compactItems = [...railItems, ...railUtility]
  const railLink = ({ isActive }) =>
    [
      'group relative flex h-11 w-11 items-center justify-center rounded-[14px] transition-colors',
      isActive ? 'bg-white text-ink shadow-rail' : 'text-[#5C5C64] hover:bg-white/70 hover:text-ink',
    ].join(' ')

  return (
    <div className="min-h-screen">
      {/* Left rail */}
      <nav
        aria-label="Main"
        className="fixed left-0 top-0 z-40 hidden h-full w-[76px] flex-col items-center gap-1.5 py-5 sm:flex"
      >
        <div className="mb-3">
          <Wordmark compact />
        </div>

        {railItems.map(({ key, label, icon: Icon, path }) => (
          <NavLink
            key={key}
            to={path}
            end={path === '/'}
            aria-label={label}
            className={railLink}
          >
            <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
            <Tooltip label={label} />
          </NavLink>
        ))}

        <div className="mt-auto flex flex-col items-center gap-1.5">
          {railUtility.map(({ key, label, icon: Icon, path }) => (
            <NavLink key={key} to={path} aria-label={label} className={railLink}>
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              <Tooltip label={label} />
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Main column */}
      <div className="sm:pl-[76px]">
        <header className="sticky top-0 z-30 bg-canvas/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-content flex-col gap-4 px-6 py-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="min-w-0">
              <p className="text-[13px] text-muted">{dateLabel}</p>
              <h1 className="mt-1 text-[32px] font-light leading-[1.05] tracking-[-0.03em] sm:text-[40px] lg:text-[42px]">
                {greeting(today)}, {role.firstName}
              </h1>
              <p className="mt-1.5 text-[13px] text-muted">
                {role.label} <span className="px-1 text-[#B4B4BA]">·</span> {clinicLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {/* Search */}
              <button
                type="button"
                onClick={openSearch}
                aria-label="Search patient by mobile, ID or name"
                aria-haspopup="dialog"
                className="order-last flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-white/80 px-3.5 text-left text-[13.5px] text-[#9A9AA0] transition-colors hover:bg-white sm:order-none sm:w-[300px] lg:w-[360px]"
              >
                <Search size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-[#8A8A90]" />
                <span className="truncate">Search patient by mobile, ID or name</span>
                <kbd className="ml-auto shrink-0 rounded-md border border-line bg-white px-1.5 py-0.5 font-sans text-[11px] text-[#8A8A90]">
                  ⌘K
                </kbd>
              </button>

              {/* Upload report */}
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                aria-label="Upload report"
                aria-haspopup="dialog"
                title="Upload report"
                className="flex h-11 items-center gap-2 rounded-full border border-line bg-white/80 px-3 text-[13px] font-medium text-[#3A3A42] transition-colors hover:bg-white"
              >
                <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden xl:inline">Upload report</span>
              </button>

              {/* Clinic switcher */}
              {clinicLocked ? (
                <div
                  title="Scoped to your assigned clinic"
                  className="flex h-11 items-center gap-2 rounded-full border border-line bg-white/60 px-3 text-[13px] font-medium text-[#3A3A42]"
                >
                  <Building2 size={16} strokeWidth={1.5} aria-hidden="true" className="text-[#5C5C64]" />
                  <span className="max-w-[150px] truncate">{clinicLabel}</span>
                </div>
              ) : (
                <div ref={clinicRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setClinicOpen((v) => !v)}
                    aria-expanded={clinicOpen}
                    aria-haspopup="true"
                    className="flex h-11 items-center gap-2 rounded-full border border-line bg-white/80 pl-3 pr-2.5 text-[13px] font-medium transition-colors hover:bg-white"
                  >
                    <Building2 size={16} strokeWidth={1.5} aria-hidden="true" className="text-[#5C5C64]" />
                    <span className="max-w-[150px] truncate">{clinicLabel}</span>
                    <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" className="text-[#8A8A90]" />
                  </button>

                  {clinicOpen ? (
                    <Card solid className="absolute right-0 top-[calc(100%+8px)] z-40 w-[280px] overflow-hidden rounded-[20px] p-1.5">
                      <p className="px-3 pb-1.5 pt-2 text-[12px] text-muted">Working clinic</p>
                      <ul>
                        {[{ id: 'all', name: 'All clinics', address: 'Combined view' }, ...clinics].map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setClinicId(c.id)
                                setClinicOpen(false)
                              }}
                              className="flex w-full items-center justify-between gap-3 rounded-[13px] px-3 py-2.5 text-left transition-colors hover:bg-[#F3F3F5]"
                            >
                              <span>
                                <span className="block text-[13.5px] font-medium">{c.name}</span>
                                <span className="block text-[12px] text-muted">{c.address}</span>
                              </span>
                              {clinicId === c.id ? (
                                <Check size={16} strokeWidth={1.75} aria-hidden="true" className="text-ink" />
                              ) : null}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}
                </div>
              )}

              {/* Notifications */}
              <button
                type="button"
                onClick={() => setBellOpen(true)}
                aria-label="Open notifications, 3 unread"
                aria-haspopup="dialog"
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white/80 text-[#3A3A42] transition-colors hover:bg-white"
              >
                <Bell size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-[#C8552B] ring-2 ring-white" />
              </button>

              {/* User menu */}
              <div ref={userRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserOpen((v) => !v)}
                  aria-expanded={userOpen}
                  aria-haspopup="menu"
                  aria-label={`Account menu, ${role.fullName}`}
                  className="flex h-11 items-center gap-2 rounded-full border border-line bg-white/80 p-1 pr-2.5 transition-colors hover:bg-white"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#14141A] text-[12px] font-semibold text-white">
                    {role.initials}
                  </span>
                  <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" className="text-[#8A8A90]" />
                </button>

                {userOpen ? (
                  <Card solid className="absolute right-0 top-[calc(100%+8px)] z-40 w-[320px] overflow-hidden rounded-[22px]">
                    <div className="border-b border-line px-4 py-3.5">
                      <p className="text-[14px] font-semibold">{role.fullName}</p>
                      <p className="mt-0.5 text-[12.5px] text-muted">
                        {role.label} · {role.scope}
                      </p>
                    </div>

                    <div className="px-1.5 py-2">
                      <p className="px-2.5 pb-1 pt-1 text-[12px] text-muted">Preview as role</p>
                      <ul
                        role="menu"
                        aria-label="Preview as role"
                        className="max-h-[46vh] overflow-y-auto scroll-thin"
                      >
                        {Object.values(roles).map((r) => (
                          <li key={r.key} role="none">
                            <button
                              role="menuitemradio"
                              aria-checked={r.key === roleKey}
                              type="button"
                              onClick={() => {
                                setRole(r.key)
                                setUserOpen(false)
                                navigate('/')
                              }}
                              className="flex w-full items-start justify-between gap-3 rounded-[13px] px-2.5 py-2 text-left transition-colors hover:bg-[#F3F3F5]"
                            >
                              <span>
                                <span className="block text-[13px] font-medium">{r.label}</span>
                                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
                                  {r.summary}
                                </span>
                              </span>
                              {r.key === roleKey ? (
                                <Check size={15} strokeWidth={1.75} aria-hidden="true" className="mt-1 shrink-0" />
                              ) : null}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-line px-1.5 py-1.5">
                      {roleKey === 'owner' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUserOpen(false)
                            navigate('/settings')
                          }}
                          className="flex w-full items-center gap-2.5 rounded-[13px] px-2.5 py-2 text-[13px] text-[#3A3A42] transition-colors hover:bg-[#F3F3F5]"
                        >
                          <UserRound size={16} strokeWidth={1.5} aria-hidden="true" />
                          Admin settings
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={signOut}
                        className="flex w-full items-center gap-2.5 rounded-[13px] px-2.5 py-2 text-[13px] text-[#3A3A42] transition-colors hover:bg-[#F3F3F5]"
                      >
                        <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  </Card>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-content px-6 pb-28 pt-2 sm:pb-16">{children}</main>
      </div>

      {/* Compact navigation for small screens */}
      <nav
        aria-label="Main, compact"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/85 backdrop-blur-xl sm:hidden"
      >
        <ul className="flex items-stretch justify-around px-1 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5">
          {compactItems.map(({ key, label, icon: Icon, path }) => (
            <li key={key} className="flex-1">
              <NavLink
                to={path}
                end={path === '/'}
                className={({ isActive }) =>
                  [
                    'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[14px] text-[10.5px] font-medium transition-colors',
                    isActive ? 'text-ink' : 'text-[#6E6E73]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={
                        'flex h-7 w-9 items-center justify-center rounded-[9px] transition-colors ' +
                        (isActive ? 'bg-white shadow-rail' : '')
                      }
                    >
                      <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    {label.split(' ')[0]}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <Drawer
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        title="Notifications"
        description="3 unread · today"
        footer={
          <div className="flex justify-between gap-2">
            <Button size="sm" onClick={() => setReadAll(true)} disabled={readAll}>
              Mark all as read
            </Button>
            <Button size="sm" variant="primary" onClick={() => setBellOpen(false)}>
              Done
            </Button>
          </div>
        }
      >
        <ul className="space-y-1">
          {notifications.map((n) => (
            <li
              key={n.id}
              className="rounded-[16px] border border-line bg-white px-4 py-3.5"
            >
              <div className="flex gap-2.5">
                <span
                  aria-hidden="true"
                  className={
                    'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ' +
                    (n.unread && !readAll ? 'bg-[#204E9C]' : 'bg-[#DCDCE1]')
                  }
                />
                <div>
                  <p className="text-[13.5px] font-medium leading-snug">{n.title}</p>
                  <p className="mt-1 text-[12.5px] leading-snug text-muted">{n.body}</p>
                  <p className="mt-1.5 text-[11.5px] text-[#9A9AA0]">{n.time}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 px-1 text-[12px] leading-relaxed text-muted">
          Notifications are sample data and reset when you reload.
        </p>
      </Drawer>

      <UploadReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  )
}
