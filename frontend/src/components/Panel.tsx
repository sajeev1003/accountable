import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A white panel with a heading, and something in its corner if needed. */
export function Panel({
  title,
  note,
  corner,
  className,
  children,
}: {
  title: string
  note?: string
  corner?: ReactNode
  className?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn('min-w-0 rounded-panel bg-panel px-6 py-5', className)}>
      <header className="mb-2.5 flex items-start justify-between gap-3">
        <div>
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {note && <p className="text-[13px] text-ink-muted">{note}</p>}
        </div>
        {corner}
      </header>
      {children}
    </section>
  )
}
