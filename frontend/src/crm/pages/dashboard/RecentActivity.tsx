import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { ActivityIcon, isAutomatic } from '@/crm/components/ActivityIcon'
import { newestEntries } from '@/crm/logic/timelines'
import { useCrm } from '@/crm/queries'
import { formatAgo, formatMoment, useNow } from '@/lib/dates'
import { cn } from '@/lib/utils'

const SHOWN = 6

/** The newest entries of any kind. */
export function RecentActivity() {
  const entries = newestEntries(useCrm(), SHOWN)
  const now = useNow()
  return (
    <Panel title="Recent activity">
      {entries.length === 0 ? (
        <EmptyState message="No activity yet. Log a call, an email or a note on a contact's or a deal's page." />
      ) : (
        <ol>
          {entries.map(({ activity, on }) => (
            <li key={activity.id} className="grid grid-cols-[28px_minmax(0,1fr)] gap-2.5 py-[7px]">
              <ActivityIcon type={activity.type} />
              <div>
                <p
                  title={activity.description}
                  className={cn(
                    'line-clamp-2 text-[13.5px] leading-[1.35] break-words',
                    isAutomatic(activity.type) && 'text-ink-muted',
                  )}
                >
                  {activity.description}
                </p>
                <p className="mt-px text-xs text-ink-muted">
                  <Link to={`/${on.kind}s/${on.id}`} className="font-medium text-info-text hover:underline">
                    {on.name}
                  </Link>
                  ,{' '}
                  <time dateTime={activity.occurred_at} title={formatMoment(activity.occurred_at)}>
                    {formatAgo(activity.occurred_at, now)}
                  </time>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
