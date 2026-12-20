/** Short ways to make records for the unit tests. Only what a test cares about needs to be given. */
import type { Activity, Contact, Crm, Deal, Organization } from '@/crm/types'
import { buildCrm } from './records'
import { usualProbability } from './stages'

const saved = { created_at: '2026-01-01T09:00:00Z', updated_at: '2026-01-01T09:00:00Z' }

export function organization(id: number, values: Partial<Organization> = {}): Organization {
  return { id, name: `Organization ${id}`, website: null, industry: null, notes: null, ...saved, ...values }
}

export function contact(id: number, organization_id: number | null, values: Partial<Contact> = {}): Contact {
  return {
    id,
    name: `Contact ${id}`,
    email: null,
    phone: null,
    job_title: null,
    organization_id,
    status: 'lead',
    ...saved,
    ...values,
  }
}

export function deal(id: number, values: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    contact_id: 1,
    stage: 'new',
    value: 10_000,
    probability: usualProbability(values.stage ?? 'new'),
    close_date: '2027-01-15',
    position: 0,
    ...saved,
    ...values,
  }
}

export function activity(id: number, values: Partial<Activity> = {}): Activity {
  return {
    id,
    type: 'note',
    contact_id: null,
    deal_id: null,
    description: `Activity ${id}`,
    occurred_at: '2026-12-01T12:00:00Z',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    ...saved,
    ...values,
  }
}

export function crm(lists: {
  organizations?: Organization[]
  contacts?: Contact[]
  deals?: Deal[]
  activities?: Activity[]
}): Crm {
  return buildCrm(lists.organizations ?? [], lists.contacts ?? [], lists.deals ?? [], lists.activities ?? [])
}
