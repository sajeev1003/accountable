import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-card font-semibold whitespace-nowrap transition-colors select-none aria-disabled:cursor-not-allowed aria-disabled:bg-track aria-disabled:text-ink-muted [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: 'bg-primary text-ink hover:bg-[#05c493]',
        quiet: 'bg-track text-ink hover:bg-muted',
        ghost: 'bg-transparent text-ink hover:bg-track aria-disabled:bg-transparent',
        danger: 'bg-alert-text text-on-dark hover:bg-[#ad3350]',
        link: 'rounded-badge bg-transparent font-medium text-info-text hover:underline aria-disabled:bg-transparent',
      },
      size: {
        default: 'h-10 px-4 text-sm',
        small: 'h-8 rounded-control px-3 text-[13px]',
        icon: 'size-8 rounded-control',
        inline: 'h-auto p-0 text-[13px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  inactive = false,
  onClick,
  ...props
}: Omit<ComponentProps<'button'>, 'disabled'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Can't be used for now. Unlike a disabled button, it keeps the keyboard's focus. */
    inactive?: boolean
  }) {
  const classes = cn(buttonVariants({ variant, size }), className)
  if (asChild) return <Slot.Root className={classes} onClick={onClick} {...props} />
  return (
    <button
      type={type}
      className={classes}
      aria-disabled={inactive || undefined}
      onClick={inactive ? (event) => event.preventDefault() : onClick}
      {...props}
    />
  )
}

export { Button, buttonVariants }
