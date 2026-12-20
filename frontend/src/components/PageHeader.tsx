import { useEffect, type ReactNode } from 'react'

/** Names the browser tab after the screen. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Accountable`
  }, [title])
}

/** The screen's title, with a badge beside it if needed, and its actions on the right. */
export function PageHeader({ title, badge, children }: { title: string; badge?: ReactNode; children?: ReactNode }) {
  usePageTitle(title)
  return (
    <header className="mb-5 flex min-h-10 items-center justify-between gap-6">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="min-w-0 text-[28px] leading-tight font-semibold tracking-[-0.015em] break-words">{title}</h1>
        {badge}
      </div>
      {children}
    </header>
  )
}
