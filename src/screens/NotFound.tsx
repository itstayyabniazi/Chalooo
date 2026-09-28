import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Screen } from '../components/Screen'

export default function NotFound() {
  const navigate = useNavigate()
  return (
    <Screen className="justify-center">
      <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
        <h1 className="text-heading">This page doesn't exist</h1>
        <p className="text-body text-ink-muted">The trip may have been deleted, or the link is wrong.</p>
        <Button variant="primary" onClick={() => navigate('/')}>
          Go to your trips
        </Button>
      </Card>
    </Screen>
  )
}
