/** What needs doing next: the follow-ups that aren't done and are overdue, due today, or due in the next 14 days. */
import type { Activity, Crm } from '@/crm/types'
import { addDays, daysBetween } from '@/lib/dates'
import { loggedOn, type LoggedOn } from './timelines'

export type FollowUp = {
  activity: Activity
  on: LoggedOn
  due: string
  /** 0 for one that's due today, and below 0 for one that's still to come. */
  daysLate: number
}

const DAYS_AHEAD = 14
const SHOWN = 6
const OVERDUE_FIRST = 3

/** In date order, so the longest overdue comes first. */
export function followUps(crm: Crm, today: string): FollowUp[] {
  const last = addDays(today, DAYS_AHEAD)
  return crm.activities
    .filter(({ done, follow_up_date }) => !done && follow_up_date !== null && follow_up_date <= last)
    .map((activity) => {
      const due = activity.follow_up_date!
      return { activity, on: loggedOn(crm, activity), due, daysLate: daysBetween(due, today) }
    })
    .sort((a, b) => a.due.localeCompare(b.due) || a.activity.id - b.activity.id)
}

export const isOverdue = ({ daysLate }: FollowUp) => daysLate > 0

/**
 * The 6 the dashboard starts with: up to 3 overdue, then those due today, then the next ones. If there aren't
 * enough of those, more overdue ones fill the space.
 */
export function firstFollowUps(all: FollowUp[]): FollowUp[] {
  const overdue = all.filter(isOverdue)
  const others = all.slice(overdue.length)
  const overdueShown = Math.max(OVERDUE_FIRST, SHOWN - others.length)
  return [...overdue.slice(0, overdueShown), ...others].slice(0, SHOWN)
}
