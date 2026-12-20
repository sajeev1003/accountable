import { useState, type Ref } from 'react'
import { CalendarIcon, XIcon } from 'lucide-react'
import type { FieldControl } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { fieldClasses } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatDay, readDay, toDay } from '@/lib/dates'
import { cn } from '@/lib/utils'

/** Chooses a day. An empty value means none. `clearLabel` adds a button that goes back to none. */
export function DateField({
  value,
  onChange,
  clearLabel,
  disabled,
  className,
  ref,
  ...control
}: Partial<FieldControl> & {
  value: string
  onChange: (day: string) => void
  clearLabel?: string
  disabled?: boolean
  className?: string
  'aria-label'?: string
  ref?: Ref<HTMLButtonElement>
}) {
  const [open, setOpen] = useState(false)
  const chosen = value ? readDay(value) : undefined
  return (
    <div className={cn('relative', className)}>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <button
            {...control}
            ref={ref}
            type="button"
            disabled={disabled}
            className={cn(fieldClasses, 'flex h-10 items-center gap-2 text-left whitespace-nowrap', !value && 'text-ink-muted')}
          >
            <CalendarIcon className="size-4 shrink-0" />
            {value ? formatDay(value) : 'Choose a date'}
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label="Choose a date">
          <Calendar
            mode="single"
            required
            autoFocus
            selected={chosen}
            defaultMonth={chosen}
            onSelect={(date) => {
              onChange(toDay(date))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {clearLabel && value && !disabled && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={clearLabel}
          className="absolute top-1 right-1"
          onClick={() => onChange('')}
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}
