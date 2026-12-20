import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

/** Shown in place of every screen when the records can't be loaded. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert">
      <PageHeader title="Your data can't be loaded" />
      <p className="mb-5 max-w-[60ch] text-ink-muted">
        Accountable isn't answering. Check that it's still running in your terminal, then try again. Your saved data
        isn't affected.
      </p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  )
}
