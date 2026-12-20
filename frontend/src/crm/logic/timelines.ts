import type { Activity, Crm } from '@/crm/types'

/** A record an activity was logged on, for a timeline that isn't its own. */
export type LoggedOn = { kind: 'contact' | 'deal'; id: number; name: string }

export type Entry = { activity: Activity; on: LoggedOn }

// `buildCrm` has put the activities newest first, and left out any whose record is gone.

export function dealTimeline(crm: Crm, dealId: number): Entry[] {
  return entries(crm, (activity) => activity.deal_id === dealId)
}

/** Everything on the contact, and on the deals they're the main contact for now. */
export function contactTimeline(crm: Crm, contactId: number): Entry[] {
  return entries(crm, (activity) => contactOf(crm, activity) === contactId)
}

/** Everything on the contacts who work there now, and on its deals. */
export function organizationTimeline(crm: Crm, organizationId: number): Entry[] {
  return entries(crm, (activity) => {
    const record =
      activity.deal_id === null ? crm.contactById.get(activity.contact_id!) : crm.dealById.get(activity.deal_id)
    return record!.organization_id === organizationId
  })
}

/** The newest entries of any kind, for the dashboard. */
export function newestEntries(crm: Crm, count: number): Entry[] {
  return entries({ ...crm, activities: crm.activities.slice(0, count) }, () => true)
}

/** Each contact's newest timeline entry. A contact with none isn't in the map. */
export function lastActivities(crm: Crm): Map<number, Activity> {
  const last = new Map<number, Activity>()
  for (const activity of crm.activities) {
    const contactId = contactOf(crm, activity)
    if (contactId !== null && !last.has(contactId)) last.set(contactId, activity)
  }
  return last
}

export function loggedOn(crm: Crm, activity: Activity): LoggedOn {
  const [kind, id, records] =
    activity.deal_id === null
      ? (['contact', activity.contact_id!, crm.contactById] as const)
      : (['deal', activity.deal_id, crm.dealById] as const)
  return { kind, id, name: records.get(id)!.name }
}

/** Whose timeline an activity belongs on: the contact it's on, or its deal's main contact. */
function contactOf(crm: Crm, activity: Activity): number | null {
  if (activity.deal_id === null) return activity.contact_id
  return crm.dealById.get(activity.deal_id)!.contact_id
}

function entries(crm: Crm, belongs: (activity: Activity) => boolean): Entry[] {
  return crm.activities.filter(belongs).map((activity) => ({ activity, on: loggedOn(crm, activity) }))
}
