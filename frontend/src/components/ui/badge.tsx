import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/** A pale colour, with the shade of text that can be read on it. */
const tintClasses = {
  primary: 'bg-primary-tint text-on-primary-tint',
  secondary: 'bg-secondary-tint text-on-secondary-tint',
  tertiary: 'bg-tertiary-tint text-on-tertiary-tint',
  info: 'bg-info-tint text-on-info-tint',
  alert: 'bg-alert-tint text-on-alert-tint',
  ink: 'bg-ink-tint text-ink',
}

const badgeVariants = cva(
  'inline-flex h-[22px] shrink-0 items-center rounded-badge px-2 text-xs font-semibold whitespace-nowrap',
  { variants: { tint: tintClasses } },
)

type Tint = NonNullable<VariantProps<typeof badgeVariants>['tint']>

function Badge({ tint, className, ...props }: ComponentProps<'span'> & { tint: Tint }) {
  return <span className={cn(badgeVariants({ tint }), className)} {...props} />
}

export { Badge, tintClasses, type Tint }
