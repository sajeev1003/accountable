import type { ReactNode } from 'react'

/** A strip of large figures, each with a short label under it. */
export function Figures({ children }: { children: ReactNode }) {
  return <dl className="flex gap-9">{children}</dl>
}

export function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[12.5px] whitespace-nowrap text-ink-muted">{label}</dt>
      <dd className="font-mono text-2xl leading-[1.2] font-semibold tracking-[-0.02em]">{children}</dd>
    </div>
  )
}
