import { Link } from 'react-router'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

export function NotFound() {
  return (
    <>
      <PageHeader title="Not found" />
      <p className="mb-5 text-ink-muted">This page doesn't exist, or its record has been deleted.</p>
      <Button asChild>
        <Link to="/">Go to the dashboard</Link>
      </Button>
    </>
  )
}

/** Shown if a screen breaks, in place of React Router's technical message. */
export function CrashPage() {
  return (
    <main className="p-8">
      <PageHeader title="Something went wrong" />
      <p className="mb-5 text-ink-muted">Accountable couldn't show this screen. Your saved data isn't affected.</p>
      <Button asChild>
        <a href="/">Go to the dashboard</a>
      </Button>
    </main>
  )
}
