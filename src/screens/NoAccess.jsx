import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Lock } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { Button, Card, EmptyState, Pill } from '../components/ui'

export default function NoAccess({ title = 'No access', description }) {
  const navigate = useNavigate()
  const { role } = useApp()

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          <Pill tone="amber">{role.label}</Pill>
        </div>
      </div>

      <EmptyState
        icon={Lock}
        title="No access"
        description={
          description ??
          `Your current role (${role.label}) cannot open this screen. Switch roles from the account menu or go back to your home view.`
        }
        action={
          <Button variant="primary" leftIcon={ArrowLeft} onClick={() => navigate('/')}>
            Back to home
          </Button>
        }
      />
    </Card>
  )
}
