import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, UserRound } from 'lucide-react'
import { usePatientUI } from '../lib/patientUI'
import { buildProfile } from '../lib/patientProfile'
import { formatInr } from '../lib/engine'
import { Button, Card, EmptyState, Pill } from '../components/ui'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fmtDate = (date) => (date ? `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}` : '—')

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const norm = (value) => String(value ?? '').trim().toLowerCase()

export default function DuplicateReview() {
  const { primaryId, duplicateId } = useParams()
  const navigate = useNavigate()
  const { patients, mergePatients, dismissDuplicate, notify } = usePatientUI()

  const primary = patients.find((p) => p.id === primaryId)
  const duplicate = patients.find((p) => p.id === duplicateId)

  const left = useMemo(
    () => (primary ? buildProfile(primary, new Set([primary.id])) : null),
    [primary]
  )
  const right = useMemo(
    () => (duplicate ? buildProfile(duplicate, new Set([duplicate.id])) : null),
    [duplicate]
  )

  if (!primary || !duplicate || !left || !right) {
    return (
      <Card className="overflow-hidden">
        <EmptyState
          icon={UserRound}
          title="This duplicate is already resolved"
          description="The two records are no longer flagged. Open the profile to see the merged history."
          action={
            <Button leftIcon={ArrowLeft} onClick={() => navigate('/')}>
              Back to today
            </Button>
          }
        />
      </Card>
    )
  }

  const fields = [
    { label: 'Full name', a: primary.name, b: duplicate.name },
    { label: 'Patient ID', a: primary.id, b: duplicate.id },
    { label: 'Mobile number', a: primary.mobile, b: duplicate.mobile },
    { label: 'Date of birth', a: fmtDate(new Date(`${primary.dob}T00:00:00`)), b: fmtDate(new Date(`${duplicate.dob}T00:00:00`)) },
    { label: 'First visit clinic', a: primary.firstVisitClinicName, b: duplicate.firstVisitClinicName },
    { label: 'Registered on', a: fmtDate(primary.registeredAt), b: fmtDate(duplicate.registeredAt) },
    {
      label: 'WhatsApp consent',
      a: primary.consent ? 'Agreed' : 'Opted out',
      b: duplicate.consent ? 'Agreed' : 'Opted out',
    },
    { label: 'Visits on record', a: `${left.appointments.length}`, b: `${right.appointments.length}` },
    { label: 'Amount due', a: formatInr(left.due), b: formatInr(right.due) },
  ]

  const matches = fields.filter((field) => norm(field.a) === norm(field.b)).length

  const merge = () => {
    mergePatients(primary.id, duplicate.id)
    navigate(`/patients/${primary.id}`)
  }

  const dismiss = () => {
    dismissDuplicate(primary.id, duplicate.id)
    notify('Marked as different people')
    navigate('/')
  }

  return (
    <div className="space-y-6">
      <div>
        <Button size="sm" variant="quiet" leftIcon={ArrowLeft} onClick={() => navigate('/')}>
          Back to today
        </Button>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#FBEFDC] text-[#8A5A10]">
                <Copy size={17} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <h1 className="text-[22px] font-light tracking-[-0.02em]">Possible duplicate record</h1>
            </div>
            <p className="mt-2 max-w-[620px] text-[13px] leading-relaxed text-muted">
              Both records share the same mobile number. Compare the details, then keep one profile.
              Merging moves every visit, payment and prescription to the record you keep.
            </p>
          </div>
          <Pill tone="amber" dot>
            {matches} of {fields.length} fields match
          </Pill>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <PersonCard patient={primary} profile={left} tag="Primary record" />
        <PersonCard patient={duplicate} profile={right} tag="Newer record" />
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 pb-2 pt-5 sm:px-6">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Field by field</h2>
          <p className="mt-1 text-[12.5px] text-muted">Matching fields are highlighted</p>
        </div>

        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                <th scope="col" className="px-5 py-3 font-medium sm:px-6">Field</th>
                <th scope="col" className="px-4 py-3 font-medium">{primary.name}</th>
                <th scope="col" className="px-4 py-3 font-medium">{duplicate.name}</th>
                <th scope="col" className="w-[110px] px-4 py-3 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => {
                const match = norm(field.a) === norm(field.b)
                return (
                  <tr
                    key={field.label}
                    className={`border-b border-line/70 last:border-0 ${match ? 'bg-[#F1F9F4]' : ''}`}
                  >
                    <th scope="row" className="px-5 py-3 text-[13px] font-medium text-muted sm:px-6">
                      {field.label}
                    </th>
                    <td className="px-4 py-3 text-[13.5px]">{field.a}</td>
                    <td className="px-4 py-3 text-[13.5px]">{field.b}</td>
                    <td className="px-4 py-3">
                      {match ? (
                        <Pill tone="green">
                          <Check size={12} strokeWidth={2} aria-hidden="true" />
                          Match
                        </Pill>
                      ) : (
                        <Pill tone="grey">Different</Pill>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="max-w-[560px] text-[12.5px] leading-relaxed text-muted">
          Merging keeps <span className="font-medium text-ink">{primary.name}</span> ({primary.id}) and
          moves the other record’s history into it. This cannot be undone in the prototype.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={dismiss}>Not the same person</Button>
          <Button variant="primary" onClick={merge}>
            Merge into one
          </Button>
        </div>
      </Card>
    </div>
  )
}

function PersonCard({ patient, profile, tag }) {
  const rows = [
    { label: 'Mobile', value: patient.mobile },
    { label: 'First visit', value: patient.firstVisitClinicName },
    { label: 'Registered', value: fmtDate(patient.registeredAt) },
    { label: 'Visits', value: `${profile.appointments.length}` },
    { label: 'Amount due', value: profile.due > 0 ? formatInr(profile.due) : 'No dues' },
    { label: 'WhatsApp', value: patient.consent ? 'Agreed' : 'Opted out' },
  ]

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-ink text-[14px] font-semibold text-white">
          {initialsOf(patient.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[17px] font-medium">{patient.name}</p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {patient.id} · {patient.mobile}
          </p>
        </div>
        <Pill tone="grey" className="ml-auto shrink-0">
          {tag}
        </Pill>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-[11.5px] text-muted">{row.label}</dt>
            <dd className="mt-0.5 truncate text-[13px] font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
