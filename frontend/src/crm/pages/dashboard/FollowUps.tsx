import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { FollowUpCheckbox } from '@/crm/components/FollowUpCheckbox'
import { firstFollowUps, isOverdue, type FollowUp } from '@/crm/logic/followUps'
import { formatShortDay } from '@/lib/dates'
import { count, number } from '@/lib/format'
import { cn } from '@/lib/utils'

/** What needs doing next, as an agenda with the dates down the left. */
export function FollowUps({ followUps }: { followUps: FollowUp[] }) {
  const [all, setAll] = useState(false)
  const first = firstFollowUps(followUps)
  const others = followUps.length - first.length
  const overdue = followUps.filter(isOverdue).length
  return (
    <Panel
      title="Follow-ups"
      corner={
        overdue > 0 && (
          <span className="rounded-full bg-alert-text px-2.5 py-0.5 font-mono text-xs font-semibold text-on-dark">
            {number(overdue)} overdue
          </span>
        )
      }
    >
      {followUps.length === 0 ? (
        <EmptyState message="Nothing to follow up in the next 14 days. Add a follow-up date when you log an activity." />
      ) : (
        <>
          {/* The whole list scrolls inside the panel, so the rest of the dashboard stays where it is. */}
          <ol className={cn('-mx-2 px-2', all && others > 0 && 'scrollbar-slim max-h-[324px] overflow-y-auto pr-0.5')}>
            {(all ? followUps : first).map((followUp) => (
              <AgendaRow key={followUp.activity.id} {...followUp} />
            ))}
          </ol>
          {others > 0 && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="mt-1 ml-[94px] rounded-badge text-[13px] font-medium text-info-text hover:underline"
            >
              {all ? 'Show fewer' : count(others, 'more follow-up')}
            </button>
          )}
        </>
      )}
    </Panel>
  )
}

function AgendaRow({ activity, on, due, daysLate }: FollowUp) {
  const row = useRef<HTMLLIElement>(null)

  // A follow-up that's marked done leaves the list, so the keyboard's focus moves to the one beside it.
  useLayoutEffect(() => {
    const item = row.current!
    return () => {
      if (!item.querySelector('[role="checkbox"]')?.matches(':focus')) return
      const beside = item.nextElementSibling ?? item.previousElementSibling
      beside?.querySelector<HTMLElement>('[role="checkbox"]')?.focus()
    }
  }, [])

  return (
    <li
      ref={row}
      className="grid grid-cols-[64px_20px_minmax(0,1fr)] items-start gap-2.5 border-t border-line py-[7px] first:border-t-0"
    >
      <time
        dateTime={due}
        className={cn('pt-px font-mono text-[12.5px] font-semibold', daysLate > 0 && 'text-alert-text')}
      >
        {daysLate === 0 ? 'Today' : formatShortDay(due)}
      </time>
      <span title="Mark done">
        <FollowUpCheckbox activity={activity} aria-label={`Mark done: ${activity.description}`} className="mt-px" />
      </span>
      <div>
        <p title={activity.description} className="truncate leading-[1.35]">
          {activity.description}
        </p>
        <p className="mt-0.5 flex text-[12.5px]">
          <Link to={`/${on.kind}s/${on.id}`} className="truncate font-medium text-info-text hover:underline">
            {on.name}
          </Link>
          {daysLate > 0 && (
            <span className="shrink-0 font-medium text-alert-text">, {count(daysLate, 'day')} overdue</span>
          )}
        </p>
      </div>
    </li>
  )
}
