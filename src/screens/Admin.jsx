import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Clock,
  History,
  ImagePlus,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  UserCog,
} from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { useClinical } from '../lib/clinical'
import { usePatientUI } from '../lib/patientUI'
import { NOW, clinicsById, formatInr } from '../lib/engine'
import {
  REMINDER_OPTIONS,
  ROLE_LABELS,
  WHATSAPP_COST_PER_MESSAGE,
  buildActivityLog,
  buildWhatsappMetrics,
  whatsappTemplates,
} from '../lib/admin'
import { BarChart, ChartCard } from '../components/charts'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Pill,
  Select,
  Table,
  Tabs,
} from '../components/ui'
import { ClinicDrawer, RoleMatrix, StaffDrawer, TemplateBubbleCard } from '../components/admin'

const ADMIN_TABS = [
  { value: 'clinics', label: 'Clinics', path: '/clinics' },
  { value: 'staff', label: 'Staff & roles', path: '/staff' },
  { value: 'whatsapp', label: 'WhatsApp', path: '/whatsapp' },
  { value: 'activity', label: 'Activity log', path: '/activity' },
  { value: 'settings', label: 'Settings', path: '/settings' },
]

const TAB_FROM_PATH = {
  '/clinics': 'clinics',
  '/staff': 'staff',
  '/whatsapp': 'whatsapp',
  '/activity': 'activity',
  '/settings': 'settings',
  '/admin': 'clinics',
}

const LOG_STATUS_TONE = {
  Sent: 'green',
  Scheduled: 'blue',
  Cancelled: 'red',
}

const ROLE_TONE = {
  owner: 'amber',
  manager: 'blue',
  doctor: 'green',
  physio: 'green',
  receptionist: 'grey',
}

export default function Admin() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    roleKey,
    clinics,
    saveClinic,
    staffList,
    saveStaff,
    reminderTiming,
    setReminderTiming,
    branding,
    saveBranding,
    diary,
    bookings,
    overrides,
    extraPayments,
    paymentReversals,
    adminEvents,
  } = useApp()
  const { signed, sessions: extraSessions } = useClinical()
  const { patients, openPatient, notify } = usePatientUI()

  const routeTab = TAB_FROM_PATH[location.pathname] ?? 'clinics'
  const [tab, setTab] = useState(routeTab)

  useEffect(() => {
    setTab(routeTab)
  }, [routeTab])

  // Owner / Admin gate
  if (roleKey !== 'owner') {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Admin</h2>
            <Pill tone="amber">Owner / Admin only</Pill>
          </div>
        </div>
        <EmptyState
          icon={Lock}
          title="Owner / Admin access only"
          description="Clinic setup, staff permissions, WhatsApp templates, the full activity log, and document branding are managed by the Owner / Admin."
          action={
            <Button variant="primary" leftIcon={ArrowLeft} onClick={() => navigate('/')}>
              Back to home
            </Button>
          }
        />
      </Card>
    )
  }

  const handleTab = (next) => {
    setTab(next)
    const target = ADMIN_TABS.find((t) => t.value === next)?.path
    if (target && location.pathname !== target) navigate(target)
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-4 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Admin</h2>
            <Pill tone="green" dot>
              Owner / Admin
            </Pill>
          </div>
          <p className="mt-1 text-[12.5px] text-muted">
            Clinics, staff &amp; permissions, WhatsApp automation, activity audit log, and branding.
          </p>
        </div>

        <Tabs
          label="Admin sections"
          value={tab}
          onChange={handleTab}
          tabs={ADMIN_TABS}
        />
      </Card>

      {tab === 'clinics' ? (
        <ClinicsTab clinics={clinics} saveClinic={saveClinic} notify={notify} />
      ) : null}

      {tab === 'staff' ? (
        <StaffTab staffList={staffList} clinics={clinics} saveStaff={saveStaff} notify={notify} />
      ) : null}

      {tab === 'whatsapp' ? (
        <WhatsappTab
          appointments={diary}
          patients={patients}
          overrides={overrides}
          reminderTiming={reminderTiming}
          setReminderTiming={setReminderTiming}
          openPatient={openPatient}
          notify={notify}
        />
      ) : null}

      {tab === 'activity' ? (
        <ActivityTab
          clinics={clinics}
          diary={diary}
          bookings={bookings}
          overrides={overrides}
          extraPayments={extraPayments}
          paymentReversals={paymentReversals}
          signed={signed}
          extraSessions={extraSessions}
          adminEvents={adminEvents}
          openPatient={openPatient}
        />
      ) : null}

      {tab === 'settings' ? (
        <BrandingTab branding={branding} saveBranding={saveBranding} notify={notify} />
      ) : null}
    </div>
  )
}

/* --------------------------------------------------------------- 1. Clinics */

function ClinicsTab({ clinics, saveClinic, notify }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState(null)

  const openNew = () => {
    setEditing(null)
    setDrawerOpen(true)
  }

  const openEdit = (clinic) => {
    setEditing(clinic)
    setDrawerOpen(true)
  }

  const handleSave = (form) => {
    saveClinic(form)
    setDrawerOpen(false)
    notify(form.id ? `Updated ${form.name}` : `Added ${form.name}`)
  }

  const columns = [
    {
      key: 'clinic',
      header: 'Clinic',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#F1F1F4] text-[11.5px] font-semibold text-[#5C5C64]">
            {row.code}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{row.name}</p>
            <p className="truncate text-[12px] text-muted">{row.address}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => <span className="whitespace-nowrap text-[13px] tabular-nums">{row.phone || '—'}</span>,
    },
    {
      key: 'workingHours',
      header: 'Working hours',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
          <Clock size={13} strokeWidth={1.5} aria-hidden="true" />
          {row.workingHours || 'Mon–Sat · 09:00–20:00'}
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <Button size="sm" leftIcon={Pencil} onClick={() => openEdit(row)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Building2 size={16} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
              <h3 className="text-[17px] font-semibold tracking-[-0.01em]">Clinics</h3>
              <Pill tone="grey">{clinics.length}</Pill>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              Locations available in booking, billing, filters and cross-clinic patient profiles.
            </p>
          </div>
          <Button variant="primary" leftIcon={Plus} onClick={openNew}>
            Add clinic
          </Button>
        </div>

        <Table
          columns={columns}
          rows={clinics}
          rowKey="id"
          empty={
            <EmptyState
              icon={Building2}
              title="No clinics yet"
              description="Add your first clinic to start scheduling and billing."
            />
          }
        />
      </Card>

      <ClinicDrawer
        open={drawerOpen}
        clinic={editing}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </>
  )
}

/* --------------------------------------------------------- 2. Staff & roles */

function StaffTab({ staffList, clinics, saveStaff, notify }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState(null)

  const clinicLabel = (ids = []) => {
    if (ids.length >= clinics.length) return 'All clinics'
    return ids.map((id) => clinics.find((c) => c.id === id)?.short ?? clinicsById[id]?.short ?? id).join(', ')
  }

  const openNew = () => {
    setEditing(null)
    setDrawerOpen(true)
  }

  const openEdit = (member) => {
    setEditing(member)
    setDrawerOpen(true)
  }

  const handleSave = (form) => {
    saveStaff(form)
    setDrawerOpen(false)
    notify(form.id ? `Updated ${form.name}` : `Added ${form.name}`)
  }

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.name}</p>
          <p className="truncate text-[12px] text-muted">
            {row.id}
            {row.phone ? ` · ${row.phone}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Pill tone={ROLE_TONE[row.roleKey] ?? 'grey'}>{ROLE_LABELS[row.roleKey] ?? row.roleKey}</Pill>
      ),
    },
    {
      key: 'clinics',
      header: 'Clinics',
      render: (row) => <span className="text-[13px]">{clinicLabel(row.clinics)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Pill tone={row.status === 'Active' ? 'green' : 'grey'} dot>
          {row.status}
        </Pill>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      className: 'w-[1%] whitespace-nowrap',
      render: (row) => (
        <Button size="sm" leftIcon={Pencil} onClick={() => openEdit(row)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <UserCog size={16} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
              <h3 className="text-[17px] font-semibold tracking-[-0.01em]">Staff directory</h3>
              <Pill tone="grey">{staffList.length}</Pill>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              Assign each person’s role and which clinics they can access.
            </p>
          </div>
          <Button variant="primary" leftIcon={Plus} onClick={openNew}>
            Add staff
          </Button>
        </div>

        <Table
          columns={columns}
          rows={staffList}
          rowKey="id"
          className="max-h-[460px] overflow-y-auto scroll-thin"
          empty={
            <EmptyState
              icon={UserCog}
              title="No staff members yet"
              description="Add doctors, physiotherapists, receptionists or managers."
            />
          }
        />
      </Card>

      <RoleMatrix />

      <StaffDrawer
        open={drawerOpen}
        member={editing}
        clinics={clinics}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  )
}

/* ------------------------------------------------------ 3. WhatsApp messages */

const LOG_TABS = [
  { value: 'all', label: 'All' },
  { value: 'Sent', label: 'Sent' },
  { value: 'Scheduled', label: 'Scheduled' },
  { value: 'Cancelled', label: 'Cancelled' },
]

function WhatsappTab({
  appointments,
  patients,
  overrides,
  reminderTiming,
  setReminderTiming,
  openPatient,
  notify,
}) {
  const [statusFilter, setStatusFilter] = useState('all')

  const templates = useMemo(() => whatsappTemplates(reminderTiming), [reminderTiming])
  const metrics = useMemo(
    () => buildWhatsappMetrics({ appointments, patients, overrides }),
    [appointments, patients, overrides]
  )

  const filteredLog = useMemo(
    () =>
      statusFilter === 'all'
        ? metrics.log
        : metrics.log.filter((row) => row.status === statusFilter),
    [metrics.log, statusFilter]
  )

  const counts = useMemo(() => {
    const map = { all: metrics.log.length, Sent: 0, Scheduled: 0, Cancelled: 0 }
    for (const row of metrics.log) map[row.status] = (map[row.status] ?? 0) + 1
    return map
  }, [metrics.log])

  const logColumns = [
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => (
        <button type="button" onClick={() => openPatient(row.patientId)} className="text-left">
          <span className="block truncate font-medium underline-offset-2 hover:underline">
            {row.patientName}
          </span>
          <span className="block truncate text-[12px] text-muted">
            {row.patientId} · {row.clinicName}
          </span>
        </button>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <Pill tone="grey">{row.type}</Pill>,
    },
    {
      key: 'time',
      header: 'Time',
      render: (row) => <span className="whitespace-nowrap text-[13px] tabular-nums">{row.time}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (row) => (
        <Pill tone={LOG_STATUS_TONE[row.status] ?? 'grey'} dot>
          {row.status}
        </Pill>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Top row: Reminder setting + monthly spend + daily bar chart */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em]">Reminder timing</h3>
                <p className="mt-1 text-[12.5px] text-muted">
                  When automatic reminders go out before each booked visit.
                </p>
              </div>
              <Pill tone="green" dot>
                AiSensy live
              </Pill>
            </div>

            <div className="mt-4">
              <Field
                label="Send appointment reminder"
                htmlFor="wa-timing"
                hint="Moving or cancelling an appointment updates its scheduled reminder automatically."
              >
                <Select
                  id="wa-timing"
                  value={reminderTiming}
                  onChange={(e) => {
                    setReminderTiming(e.target.value)
                    notify('WhatsApp reminder timing updated')
                  }}
                >
                  {REMINDER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">Messages this month</p>
              <p className="mt-2 text-[28px] font-medium leading-none tracking-[-0.025em] tabular-nums">
                {metrics.monthCount.toLocaleString('en-IN')}
              </p>
              <p className="mt-2 text-[12px] text-muted">Dec 2026 · confirmations &amp; reminders</p>
            </Card>
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">Estimated message cost</p>
              <p className="mt-2 text-[28px] font-medium leading-none tracking-[-0.025em] tabular-nums">
                ₹{metrics.estimatedCost.toFixed(2)}
              </p>
              <p className="mt-2 text-[12px] text-muted">
                At ₹{WHATSAPP_COST_PER_MESSAGE.toFixed(3)} per message
              </p>
            </Card>
          </div>
        </div>

        <ChartCard
          className="xl:col-span-7"
          title="Messages sent per day"
          subtitle="1–11 Dec 2026 · WhatsApp confirmations and reminders"
          empty={metrics.dailySeries.every((d) => d.value === 0)}
          footer={
            <p className="text-[11.5px] text-muted">
              Patients who opted out of WhatsApp are excluded automatically.
            </p>
          }
        >
          <BarChart
            data={metrics.dailySeries}
            bars={[{ key: 'value', label: 'Messages', color: '#0B7A55' }]}
            height={224}
            valueFormat={(v) => `${v} msgs`}
            tickFormat={(v) => `${v}`}
            valueLabel="Messages"
          />
        </ChartCard>
      </div>

      {/* Templates */}
      <section aria-labelledby="wa-templates-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 id="wa-templates-heading" className="text-[17px] font-semibold tracking-[-0.01em]">
              Approved templates
            </h3>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Strictly appointment details and one-time codes — no diagnosis or prescription notes.
            </p>
          </div>
          <Pill tone="grey">{templates.length} templates</Pill>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <TemplateBubbleCard key={tpl.id} template={tpl} />
          ))}
        </div>
      </section>

      {/* Message log */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
              <h3 className="text-[17px] font-semibold tracking-[-0.01em]">Message log</h3>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              Recent confirmations and upcoming reminders across all clinics.
            </p>
          </div>
          <Tabs
            label="Filter message log"
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={LOG_TABS.map((t) => ({ ...t, count: counts[t.value] ?? 0 }))}
          />
        </div>

        <Table
          columns={logColumns}
          rows={filteredLog}
          rowKey="id"
          className="max-h-[460px] overflow-y-auto scroll-thin"
          empty={
            <div className="px-2 py-8 text-center text-[13px] text-muted">
              No messages match this status filter.
            </div>
          }
        />
      </Card>
    </div>
  )
}

/* ----------------------------------------------------------- 4. Activity log */

const CATEGORIES = ['all', 'Clinical', 'Appointments', 'Billing', 'Admin']

function ActivityTab({
  clinics,
  diary,
  bookings,
  overrides,
  extraPayments,
  paymentReversals,
  signed,
  extraSessions,
  adminEvents,
  openPatient,
}) {
  const [query, setQuery] = useState('')
  const [clinicFilter, setClinicFilter] = useState('all')
  const [category, setCategory] = useState('all')

  const allEvents = useMemo(
    () =>
      buildActivityLog({
        clinics,
        appointments: diary,
        bookings,
        overrides,
        extraPayments,
        paymentReversals,
        signedPrescriptions: signed,
        extraSessions,
        adminEvents,
      }),
    [
      clinics,
      diary,
      bookings,
      overrides,
      extraPayments,
      paymentReversals,
      signed,
      extraSessions,
      adminEvents,
    ]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allEvents.filter((ev) => {
      if (clinicFilter !== 'all' && ev.clinicId !== clinicFilter) return false
      if (category !== 'all' && ev.category !== category) return false
      if (!q) return true
      return (
        ev.user.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.record.toLowerCase().includes(q) ||
        ev.clinic.toLowerCase().includes(q)
      )
    })
  }, [allEvents, query, clinicFilter, category])

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.user}</p>
          <p className="truncate text-[12px] text-muted">{row.role}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span>{row.action}</span>
          <Pill tone="grey" className="text-[11px]">
            {row.category}
          </Pill>
        </div>
      ),
    },
    {
      key: 'record',
      header: 'Record',
      render: (row) =>
        row.patientId ? (
          <button
            type="button"
            onClick={() => openPatient(row.patientId)}
            className="text-left text-[13px] font-medium underline-offset-2 hover:underline"
          >
            {row.record}
          </button>
        ) : (
          <span className="text-[13px] text-muted">{row.record}</span>
        ),
    },
    {
      key: 'clinic',
      header: 'Clinic',
      render: (row) => <span className="text-[13px]">{row.clinic}</span>,
    },
    {
      key: 'time',
      header: 'Time',
      align: 'right',
      render: (row) => <span className="whitespace-nowrap text-[12.5px] tabular-nums text-muted">{row.timeLabel}</span>,
    },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="space-y-4 px-5 pb-4 pt-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <History size={16} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
              <h3 className="text-[17px] font-semibold tracking-[-0.01em]">Activity log</h3>
              <Pill tone="grey">{filtered.length}</Pill>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              Every clinical, billing, appointment and admin change, newest first.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_200px_180px]">
          <div className="relative">
            <Search
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8A90]"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search user, action or record…"
              className="pl-10"
              aria-label="Search activity log"
            />
          </div>

          <Select
            aria-label="Filter by clinic"
            value={clinicFilter}
            onChange={(e) => setClinicFilter(e.target.value)}
          >
            <option value="all">All clinics</option>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by action type"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All actions' : cat}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Table
        columns={columns}
        rows={filtered}
        rowKey="id"
        className="max-h-[540px] overflow-y-auto scroll-thin"
        empty={
          <div className="px-2 py-10 text-center text-[13px] text-muted">
            No activity matches your search or filters.
          </div>
        }
      />
    </Card>
  )
}

/* --------------------------------------------------------------- 5. Settings */

function BrandingTab({ branding, saveBranding, notify }) {
  const [form, setForm] = useState(branding)

  useEffect(() => {
    setForm(branding)
  }, [branding])

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoUrl: reader.result }))
      }
    }
    reader.readAsDataURL(file)
  }

  const submit = (e) => {
    e.preventDefault()
    saveBranding({
      ...form,
      headerTitle: form.headerTitle.trim() || 'Kinesis Physiocare',
      headerSubtitle: form.headerSubtitle.trim(),
    })
    notify('Receipt & prescription branding saved')
  }

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <Card className="p-5 sm:p-6 xl:col-span-6">
        <div className="flex items-center gap-2">
          <Settings size={16} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
          <h3 className="text-[17px] font-semibold tracking-[-0.01em]">
            Receipt &amp; prescription branding
          </h3>
        </div>
        <p className="mt-1 text-[12.5px] text-muted">
          Shown at the top of printed receipts and A4 digital prescriptions.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-5">
          <div>
            <p className="text-[13px] font-medium text-muted">Logo slot</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 rounded-[18px] border border-line bg-white p-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-ink text-white">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt="Clinic logo preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="dot-num text-[24px] leading-none">
                    {(form.headerTitle || 'K').trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium">
                  {form.logoUrl ? 'Custom logo uploaded' : 'Default monogram mark'}
                </p>
                <p className="mt-0.5 text-[12px] text-muted">PNG, JPG or SVG · square mark works best.</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#EDEDF0] px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-[#E4E4E8]">
                    <ImagePlus size={14} strokeWidth={1.5} aria-hidden="true" />
                    Upload logo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFile}
                      className="sr-only"
                    />
                  </label>
                  {form.logoUrl ? (
                    <Button
                      size="sm"
                      variant="quiet"
                      leftIcon={RotateCcw}
                      onClick={() => setForm((prev) => ({ ...prev, logoUrl: '' }))}
                    >
                      Reset
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <Field label="Header title" htmlFor="brand-title">
            <Input
              id="brand-title"
              value={form.headerTitle}
              onChange={(e) => setForm((prev) => ({ ...prev, headerTitle: e.target.value }))}
              placeholder="Kinesis Physiocare"
            />
          </Field>

          <Field
            label="Header text / registration line"
            htmlFor="brand-subtitle"
            hint="Displayed directly under the brand name on receipts and prescriptions."
          >
            <Input
              id="brand-subtitle"
              value={form.headerSubtitle}
              onChange={(e) => setForm((prev) => ({ ...prev, headerSubtitle: e.target.value }))}
              placeholder="Physiotherapy & Sports Rehabilitation"
            />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" variant="primary">
              Save branding
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-6 xl:col-span-6">
        <Card solid className="p-6">
          <p className="mb-3 text-[11.5px] font-medium uppercase tracking-[0.06em] text-muted">
            Receipt header preview
          </p>
          <div className="rounded-[14px] border border-line bg-white p-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E8] pb-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-ink text-white">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="dot-num text-[18px] leading-none">
                      {(form.headerTitle || 'K').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </span>
                <div>
                  <p className="text-[16px] font-semibold tracking-[-0.01em]">
                    {form.headerTitle || 'Kinesis Physiocare'}
                  </p>
                  {form.headerSubtitle ? (
                    <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">{form.headerSubtitle}</p>
                  ) : null}
                  <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">
                    Clinic A – Noida · Sector 62, Noida
                  </p>
                </div>
              </div>
              <div className="text-right text-[11.5px] text-[#6E6E73]">
                <p className="font-semibold text-ink">Receipt</p>
                <p>KP/26-27/1042</p>
                <p>11 Dec 2026</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
              <span>Paid · UPI</span>
              <span className="font-semibold text-ink tabular-nums">{formatInr(1800)}</span>
            </div>
          </div>
        </Card>

        <Card solid className="p-6">
          <p className="mb-3 text-[11.5px] font-medium uppercase tracking-[0.06em] text-muted">
            Prescription header preview
          </p>
          <div className="rounded-[14px] border border-line bg-white p-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E8] pb-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-ink text-white">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="dot-num text-[18px] leading-none">
                      {(form.headerTitle || 'K').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </span>
                <div>
                  <p className="text-[16px] font-semibold tracking-[-0.01em]">
                    {form.headerTitle || 'Kinesis Physiocare'}
                  </p>
                  {form.headerSubtitle ? (
                    <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">{form.headerSubtitle}</p>
                  ) : null}
                  <p className="mt-0.5 text-[11.5px] text-[#6E6E73]">Clinic A – Noida</p>
                </div>
              </div>
              <div className="text-right text-[11.5px] text-[#6E6E73]">
                <p>Prescription v1</p>
                <p>{NOW.getDate()} Dec 2026</p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-muted">
              Rx · 8 sessions · 3× week · Manual therapy, Exercise therapy
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
