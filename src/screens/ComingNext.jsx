import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { Button, Card, EmptyState, Pill } from '../components/ui'
import NoAccess from './NoAccess'

export default function ComingNext() {
  const { section } = useParams()
  const navigate = useNavigate()
  const { role } = useApp()

  const item = role.nav.find((n) => n.path === `/${section}`)
  if (!item) return <NoAccess />
  const label = item.label

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="flex items-center gap-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{label}</h2>
          <Pill tone="outline">Not built yet</Pill>
        </div>
        <span className="hidden text-[12.5px] text-muted sm:block">{role.label}</span>
      </div>

      <EmptyState
        icon={Sparkles}
        title="Coming next"
        description={`${label} is part of the next build. For now this prototype covers the design system, the app shell with roles and clinics, and sign-in.`}
        action={
          <Button variant="primary" leftIcon={ArrowLeft} onClick={() => navigate('/')}>
            Back to home
          </Button>
        }
      />

      <div className="border-t border-line px-6 py-4">
        <p className="text-[12.5px] text-muted">
          Your role can open: Home
          {role.nav.map((n) => `, ${n.label}`).join('')}.
        </p>
      </div>
    </Card>
  )
}
