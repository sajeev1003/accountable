import { useId, useState } from 'react'
import { PencilIcon, Trash2Icon } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DeleteDialog } from '@/components/DeleteDialog'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { ActivityForm } from '@/crm/components/ActivityForm'
import { ActivityIcon, activityName, isAutomatic } from '@/crm/components/ActivityIcon'
import { FollowUpCheckbox } from '@/crm/components/FollowUpCheckbox'
import { activityDeleteWarning } from '@/crm/logic/messages'
import type { Entry, LoggedOn } from '@/crm/logic/timelines'
import { useDelete } from '@/crm/queries'
import type { Activity } from '@/crm/types'
import { formatAgo, formatDay, formatMoment, useNow, useToday } from '@/lib/dates'
import { cn } from '@/lib/utils'

/** What has happened, newest first. `of` is the record it's shown for, so entries from other records say where they're from. */
export function Timeline({
  entries,
  of,
  emptyMessage,
}: {
  entries: Entry[]
  of: { kind: 'organization' | 'contact' | 'deal'; id: number }
  emptyMessage: string
}) {
  const now = useNow()
  const remove = useDelete('activities')
  const [editing, setEditing] = useState<Activity>()
  const [deleting, setDeleting] = useState<Activity>()

  return (
    <>
      {/* The dialogs stay open if their activity is deleted elsewhere, even when it was the last one here. */}
      {entries.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : (
        <ol className="grid">
          {entries.map(({ activity, on }) => (
            <TimelineEntry
              key={activity.id}
              activity={activity}
              on={on.kind === of.kind && on.id === of.id ? undefined : on}
              now={now}
              onEdit={() => setEditing(activity)}
              onDelete={() => setDeleting(activity)}
            />
          ))}
        </ol>
      )}
      {editing && <ActivityForm activity={editing} onClose={() => setEditing(undefined)} />}
      {deleting && (
        <DeleteDialog
          name={`this ${activityName(deleting.type).toLowerCase()}`}
          warning={activityDeleteWarning(deleting)}
          onDelete={async () => {
            await remove.mutateAsync(deleting.id)
            toast.success(`${activityName(deleting.type)} deleted.`)
          }}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  )
}

function TimelineEntry({
  activity,
  on,
  now,
  onEdit,
  onDelete,
}: {
  activity: Activity
  on?: LoggedOn
  now: Date
  onEdit: () => void
  onDelete: () => void
}) {
  const automatic = isAutomatic(activity.type)
  const name = `${activityName(activity.type).toLowerCase()}: ${activity.description.slice(0, 60)}`
  return (
    <li className="flex gap-3 border-t border-line py-3 first:border-t-0">
      <ActivityIcon type={activity.type} />
      <div className="min-w-0 flex-1 pt-1">
        <p className={cn('max-w-[90ch] break-words whitespace-pre-line', automatic && 'text-ink-muted')}>
          {activity.description}
        </p>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {on && (
            <>
              {on.kind === 'deal' ? 'on deal ' : 'with contact '}
              <Link to={`/${on.kind}s/${on.id}`} className="font-medium text-info-text hover:underline">
                {on.name}
              </Link>
              ,{' '}
            </>
          )}
          <time dateTime={activity.occurred_at}>
            {formatAgo(activity.occurred_at, now)}, {formatMoment(activity.occurred_at)}
          </time>
        </p>
        {activity.follow_up_date && <FollowUpChip activity={activity} day={activity.follow_up_date} />}
      </div>
      {!automatic && (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label={`Edit ${name}`} onClick={onEdit}>
            <PencilIcon />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} onClick={onDelete}>
            <Trash2Icon />
          </Button>
        </div>
      )}
    </li>
  )
}

function FollowUpChip({ activity, day }: { activity: Activity; day: string }) {
  const id = useId()
  const today = useToday()
  const overdue = !activity.done && day < today
  return (
    <span
      className={cn(
        'mt-2 inline-flex items-center gap-2 rounded-control px-2.5 py-1.5 text-[13px]',
        overdue ? 'bg-alert-tint font-semibold text-on-alert-tint' : 'bg-page font-medium',
      )}
    >
      <FollowUpCheckbox activity={activity} id={id} />
      <label htmlFor={id} className="cursor-pointer">
        Follow up {formatDay(day)}
        {overdue && ', overdue'}
      </label>
    </span>
  )
}
