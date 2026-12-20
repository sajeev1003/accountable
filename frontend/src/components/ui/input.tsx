import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const fieldClasses =
  'w-full rounded-control border border-field bg-panel px-3 text-sm text-ink placeholder:text-ink-muted disabled:cursor-not-allowed disabled:border-muted disabled:bg-page disabled:text-ink-muted aria-invalid:border-alert-text'

function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClasses, 'h-10', className)} {...props} />
}

export { Input, fieldClasses }
