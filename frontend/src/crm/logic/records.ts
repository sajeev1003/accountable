import type { Activity, Contact, Crm, Deal, Organization } from '@/crm/types'
import { isOpen } from './stages'

/**
 * Puts the four lists together, with the activities in timeline order. After a delete the lists arrive one by one,
 * so an activity whose record has already gone is left out.
 */
export function buildCrm(
  organizations: Organization[],
  contacts: Contact[],
  deals: Deal[],
  activities: Activity[],
): Crm {
  const contactById = byId(contacts)
  const dealById = byId(deals)
  const onARecord = ({ contact_id, deal_id }: Activity) =>
    deal_id === null ? contactById.has(contact_id!) : dealById.has(deal_id)
  return {
    organizations,
    contacts,
    deals,
    activities: newestFirst(activities.filter(onARecord)),
    organizationById: byId(organizations),
    contactById,
    dealById,
  }
}

function byId<Item extends { id: number }>(items: Item[]): Map<number, Item> {
  return new Map(items.map((item) => [item.id, item]))
}

function newestFirst(activities: Activity[]): Activity[] {
  return activities
    .map((activity) => ({ activity, time: Date.parse(activity.occurred_at) }))
    .sort((a, b) => b.time - a.time || b.activity.id - a.activity.id)
    .map(({ activity }) => activity)
}

/** The name of a linked record, or null when the link is blank. */
export function nameOf(records: Map<number, { name: string }>, id: number | null): string | null {
  return id === null ? null : (records.get(id)?.name ?? null)
}

/** Sorts records by name, ignoring case. */
export function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })
}

/** A record's deals, with the open ones first, soonest to close at the top, then the closed ones, newest first. */
export function openDealsFirst(deals: Deal[]): Deal[] {
  return [...deals].sort((a, b) => {
    if (isOpen(a.stage) !== isOpen(b.stage)) return isOpen(a.stage) ? -1 : 1
    return isOpen(a.stage) ? a.close_date.localeCompare(b.close_date) : b.close_date.localeCompare(a.close_date)
  })
}
