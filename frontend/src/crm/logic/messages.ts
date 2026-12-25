/** The sentences Accountable writes from the data. */
import { formatDay } from '@/lib/dates'
import { count, number } from '@/lib/format'
import type { Activity, Contact, Crm, Deal, Organization, SavedDeal, Stage } from '@/crm/types'
import { isOpen, stageName } from './stages'

const CANT_UNDO = "This can't be undone."

/** Such as "Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone." */
export function organizationDeleteWarning(crm: Crm, { id }: Organization): string {
  const contacts = crm.contacts.filter((contact) => contact.organization_id === id).length
  const deals = crm.deals.filter((deal) => deal.organization_id === id).length
  const kept = [contacts && count(contacts, 'contact'), deals && count(deals, 'deal')].filter(Boolean).join(' and ')
  return join(kept ? `Its ${kept} will be kept, with no organization.` : 'It has no contacts or deals.', CANT_UNDO)
}

export function contactDeleteWarning(crm: Crm, { id }: Contact): string {
  const deals = crm.deals.filter((deal) => deal.contact_id === id).length
  const activities = crm.activities.filter((activity) => activity.contact_id === id).length
  return join(
    deals > 0 && `Their ${count(deals, 'deal')} will be kept, with no main contact.`,
    activities > 0 && `The ${count(activities, 'activity', 'activities')} logged on them will be deleted.`,
    deals + activities === 0 && 'They have no deals or activities.',
    CANT_UNDO,
  )
}

export function dealDeleteWarning(crm: Crm, { id }: Deal): string {
  const activities = crm.activities.filter((activity) => activity.deal_id === id).length
  return join(
    activities > 0
      ? `Its ${count(activities, 'activity', 'activities')}, stage changes included, will be deleted.`
      : 'It has no activities.',
    CANT_UNDO,
  )
}

export function activityDeleteWarning({ follow_up_date, done }: Activity): string {
  return join(follow_up_date !== null && !done && 'Its follow-up will go too.', CANT_UNDO)
}

/** Names everything that changed with a deal's stage, such as "Moved to Won. Dana Ruiz is now a customer." */
export function movedMessage(deal: SavedDeal): string {
  return join(
    `Moved to ${stageName(deal.stage)}.`,
    newCustomer(deal),
    !isOpen(deal.stage) && `The close date is now ${formatDay(deal.close_date)}.`,
  )
}

/** After the deal form is saved. `before` is its stage before, or undefined for a new deal. */
export function savedDealMessage(deal: SavedDeal, before?: Stage): string {
  if (before === undefined) return join(`${deal.name} added.`, newCustomer(deal))
  return join(`${deal.name} saved.`, deal.stage !== before && movedMessage(deal))
}

function newCustomer(deal: SavedDeal): string | false {
  return deal.new_customer !== null && `${deal.new_customer.name} is now a customer.`
}

/** The dashboard's line under the greeting. `overdue` is the part shown in bold. */
export function followUpLine(overdue: number, dueToday: number): { before: string; overdue: string; after: string } {
  if (overdue > 0) {
    const today = dueToday > 0 ? `${number(dueToday)} due today` : 'none due today'
    return { before: 'You have ', overdue: count(overdue, 'overdue follow-up'), after: ` and ${today}.` }
  }
  const after =
    dueToday > 0
      ? `Nothing is overdue. You have ${count(dueToday, 'follow-up')} due today.`
      : 'Nothing is overdue or due today.'
  return { before: '', overdue: '', after }
}

/** Where a card is on the board, for screen readers, such as "place 2 in Qualified". `index` counts from 0. */
export function placeName(stage: Stage, index: number): string {
  return `place ${number(index + 1)} in ${stageName(stage)}`
}

export function greeting(hour: number): string {
  const time = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  return `Good ${time}. Here's where sales stand.`
}

function join(...sentences: (string | false)[]): string {
  return sentences.filter(Boolean).join(' ')
}
