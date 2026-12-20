import type { ComponentProps } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { cn } from '@/lib/utils'

const navButton = 'grid size-8 place-items-center rounded-control hover:bg-page aria-disabled:opacity-40'

function Calendar({ className, ...props }: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      showOutsideDays
      className={cn('p-3', className)}
      classNames={{
        months: 'relative',
        nav: 'absolute inset-x-0 top-0 flex justify-between',
        button_previous: navButton,
        button_next: navButton,
        month_caption: 'flex h-8 items-center justify-center font-semibold',
        month_grid: 'mt-2 border-collapse',
        weekday: 'size-9 text-xs font-medium text-ink-muted',
        day: 'size-9 p-0 text-center',
        day_button: 'size-9 rounded-control text-[13px] hover:bg-page',
        today: 'font-bold [&>button]:bg-track',
        selected: 'font-semibold [&>button]:bg-primary [&>button]:hover:bg-primary',
        outside: 'text-ink-muted',
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? <ChevronLeftIcon className="size-4" /> : <ChevronRightIcon className="size-4" />,
      }}
      {...props}
    />
  )
}

export { Calendar }
