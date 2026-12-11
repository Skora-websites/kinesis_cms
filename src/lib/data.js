import {
  Users,
  CalendarDays,
  ReceiptIndianRupee,
  Stethoscope,
  ClipboardList,
  Activity,
  CalendarClock,
  ChartNoAxesColumn,
  Building2,
  UserCog,
  Settings,
} from 'lucide-react'

export const clinics = [
  {
    id: 'noida',
    code: 'ND',
    name: 'Clinic A – Noida',
    short: 'Noida',
    address: 'Sector 62, Noida',
    phone: '+91 120 412 8801',
    workingHours: 'Mon–Sat · 09:00–20:00',
  },
  {
    id: 'ghaziabad',
    code: 'GZ',
    name: 'Clinic B – Ghaziabad',
    short: 'Ghaziabad',
    address: 'Indirapuram, Ghaziabad',
    phone: '+91 120 418 7740',
    workingHours: 'Mon–Sat · 09:00–20:00',
  },
  {
    id: 'delhi',
    code: 'DL',
    name: 'Clinic C – Delhi',
    short: 'Delhi',
    address: 'Lajpat Nagar, Delhi',
    phone: '+91 11 4602 3319',
    workingHours: 'Mon–Sat · 09:30–20:00',
  },
]

export const roles = {
  receptionist: {
    key: 'receptionist',
    label: 'Receptionist',
    firstName: 'Priya',
    fullName: 'Priya Nair',
    initials: 'PN',
    scope: 'All clinics',
    summary: 'Finds patients, books appointments, records payments.',
    nav: [
      { key: 'patients', label: 'Patients', icon: Users, path: '/patients' },
      { key: 'appointments', label: 'Appointments', icon: CalendarDays, path: '/appointments' },
      { key: 'billing', label: 'Billing', icon: ReceiptIndianRupee, path: '/billing' },
    ],
    primaryAction: 'Book appointment',
  },
  doctor: {
    key: 'doctor',
    label: 'Doctor',
    firstName: 'Arjun',
    fullName: 'Dr. Arjun Mehta',
    initials: 'AM',
    scope: 'Clinic A – Noida',
    summary: 'Reads history, records the consultation, writes prescriptions.',
    nav: [
      { key: 'appointments', label: 'Appointments', icon: CalendarDays, path: '/appointments' },
      { key: 'patients', label: 'Patients', icon: Users, path: '/patients' },
      { key: 'consultations', label: 'Consultations', icon: Stethoscope, path: '/consultations' },
      { key: 'prescriptions', label: 'Prescriptions', icon: ClipboardList, path: '/prescriptions' },
    ],
    primaryAction: 'Open next patient',
  },
  physio: {
    key: 'physio',
    label: 'Physiotherapist',
    firstName: 'Sneha',
    fullName: 'Sneha Kulkarni',
    initials: 'SK',
    scope: 'Clinic A – Noida',
    summary: 'Records each session and books the next one.',
    nav: [
      { key: 'appointments', label: 'Appointments', icon: CalendarDays, path: '/appointments' },
      { key: 'patients', label: 'Patients', icon: Users, path: '/patients' },
      { key: 'sessions', label: 'Sessions', icon: Activity, path: '/sessions' },
      { key: 'plans', label: 'Treatment plans', icon: ClipboardList, path: '/plans' },
    ],
    primaryAction: 'Start next session',
  },
  manager: {
    key: 'manager',
    label: 'Clinic Manager',
    firstName: 'Rakesh',
    fullName: 'Rakesh Verma',
    initials: 'RV',
    scope: 'Clinic B – Ghaziabad',
    summary: 'Views the clinic’s appointments, collections and reports.',
    nav: [
      { key: 'reports', label: 'Reports', icon: ChartNoAxesColumn, path: '/reports' },
      { key: 'billing', label: 'Billing', icon: ReceiptIndianRupee, path: '/billing' },
      { key: 'appointments', label: 'Appointments', icon: CalendarClock, path: '/appointments' },
    ],
    primaryAction: 'Book appointment',
  },
  owner: {
    key: 'owner',
    label: 'Owner / Admin',
    firstName: 'Ananya',
    fullName: 'Ananya Rao',
    initials: 'AR',
    scope: 'All clinics',
    summary: 'Sets up clinics and staff, views combined reports.',
    nav: [
      { key: 'appointments', label: 'Appointments', icon: CalendarDays, path: '/appointments' },
      { key: 'billing', label: 'Billing', icon: ReceiptIndianRupee, path: '/billing' },
      { key: 'reports', label: 'Reports', icon: ChartNoAxesColumn, path: '/reports' },
      { key: 'clinics', label: 'Clinics', icon: Building2, path: '/clinics' },
      { key: 'staff', label: 'Staff', icon: UserCog, path: '/staff' },
      { key: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
    ],
    primaryAction: 'Book appointment',
  },
}

export const notifications = [
  { id: 'n1', title: '4 patients have a balance over ₹5,000', body: 'Oldest due date: 2 December 2026.', time: '12 min ago', unread: true },
  { id: 'n2', title: 'Dr. Reshma Iyer is on leave on 14 December', body: 'Six appointments need a new practitioner.', time: '48 min ago', unread: true },
  { id: 'n3', title: 'WhatsApp reminders sent for tomorrow', body: '23 of 26 confirmations delivered.', time: '2 hours ago', unread: true },
  { id: 'n4', title: 'Payment recorded at Clinic C – Delhi', body: '₹18,000 against invoice KP-1042.', time: 'Yesterday, 6:14 PM', unread: false },
  { id: 'n5', title: 'New patient registered', body: 'Ayesha Khan · Clinic B – Ghaziabad.', time: 'Yesterday, 4:02 PM', unread: false },
]

export const longDate = (date = new Date()) =>
  date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
