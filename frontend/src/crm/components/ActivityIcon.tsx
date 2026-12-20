import { ArrowRightIcon, MailIcon, PhoneIcon, StickyNoteIcon, UserCheckIcon, type LucideIcon } from 'lucide-react'
import type { ActivityType } from '@/crm/types'
import { cn } from '@/lib/utils'

const types: Record<ActivityType, { name: string; Icon: LucideIcon; colors: string }> = {
  note: { name: 'Note', Icon: StickyNoteIcon, colors: 'bg-tertiary-tint text-on-tertiary-tint' },
  call: { name: 'Call', Icon: PhoneIcon, colors: 'bg-primary-tint text-on-primary-tint' },
  email: { name: 'Email', Icon: MailIcon, colors: 'bg-secondary-tint text-on-secondary-tint' },
  stage_change: { name: 'Stage change', Icon: ArrowRightIcon, colors: 'bg-track text-ink-muted' },
  status_change: { name: 'Status change', Icon: UserCheckIcon, colors: 'bg-track text-ink-muted' },
}

export function activityName(type: ActivityType): string {
  return types[type].name
}

/** Stage and status changes, which Accountable writes by itself. */
export function isAutomatic(type: ActivityType): boolean {
  return type === 'stage_change' || type === 'status_change'
}

export function ActivityIcon({ type }: { type: ActivityType }) {
  const { name, Icon, colors } = types[type]
  return (
    <span role="img" aria-label={name} className={cn('grid size-7 shrink-0 place-items-center rounded-lg', colors)}>
      <Icon className="size-[15px]" />
    </span>
  )
}
