/** One row for each record, with everything its table shows, sorts and searches. */
import type { Contact, Crm, Deal, Organization } from '@/crm/types'
import { expectedRevenue } from './metrics'
import { nameOf } from './records'
import { isOpen, stageName, stageOrder } from './stages'
import { lastActivities } from './timelines'

export type OrganizationRow = Organization & { contacts: number; openDeals: number; openPipeline: number }

export function organizationRows(crm: Crm): OrganizationRow[] {
  const rows = new Map(
    crm.organizations.map((organization) => [
      organization.id,
      { ...organization, contacts: 0, openDeals: 0, openPipeline: 0 },
    ]),
  )
  for (const contact of crm.contacts) {
    const row = rows.get(contact.organization_id!)
    if (row) row.contacts += 1
  }
  for (const deal of crm.deals) {
    const row = rows.get(deal.organization_id!)
    if (!row || !isOpen(deal.stage)) continue
    row.openDeals += 1
    row.openPipeline += deal.value
  }
  return [...rows.values()]
}

export type ContactRow = Contact & { organization: string | null; lastActivity: string | null }

export function contactRows(crm: Crm): ContactRow[] {
  const last = lastActivities(crm)
  return crm.contacts.map((contact) => ({
    ...contact,
    organization: nameOf(crm.organizationById, contact.organization_id),
    lastActivity: last.get(contact.id)?.occurred_at ?? null,
  }))
}

export type DealRow = Deal & {
  organization: string | null
  contact: string | null
  stageName: string
  stageOrder: number
  expected: number
}

export function dealRows(crm: Crm): DealRow[] {
  return crm.deals.map((deal) => ({
    ...deal,
    organization: nameOf(crm.organizationById, deal.organization_id),
    contact: nameOf(crm.contactById, deal.contact_id),
    stageName: stageName(deal.stage),
    stageOrder: stageOrder(deal.stage),
    expected: expectedRevenue([deal]),
  }))
}
