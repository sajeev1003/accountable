import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A record's key facts, each with its label. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="flex flex-wrap gap-x-10 gap-y-4">{children}</dl>
}

export function Fact({ label, figure, children }: { label: string; figure?: boolean; children: ReactNode }) {
  return (
    <div className="max-w-full min-w-0">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd
        className={cn(
          'mt-0.5 flex min-h-7 items-center break-words',
          figure ? 'font-mono text-lg font-semibold tracking-[-0.02em]' : 'text-[15px] font-medium',
        )}
      >
        {children}
      </dd>
    </div>
  )
}
