import type { ReactNode } from 'react'

/** What a list says when it has nothing in it, and what to do next. */
export function EmptyState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 px-6 py-12 text-center">
      <p className="max-w-[46ch] text-ink-muted">{message}</p>
      {children}
    </div>
  )
}
