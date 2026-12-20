export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type LoggedType = 'note' | 'call' | 'email'
export type ActivityType = LoggedType | 'stage_change' | 'status_change'

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: Status
  created_at: string
  updated_at: string
}

export type Deal = {
  id: number
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: Stage
  value: number
  probability: number
  close_date: string
  position: number
  created_at: string
  updated_at: string
}

/** A deal just added, edited or moved, and who became a customer because of it, if anyone. */
export type SavedDeal = Deal & { new_customer: { id: number; name: string } | null }

export type Activity = {
  id: number
  type: ActivityType
  contact_id: number | null
  deal_id: number | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  from_stage: Stage | null
  to_stage: Stage | null
  created_at: string
  updated_at: string
}

/** Every record, with the linked ones easy to look up. */
export type Crm = {
  organizations: Organization[]
  contacts: Contact[]
  deals: Deal[]
  /** Newest first, by when they happened, then by when they were saved. */
  activities: Activity[]
  organizationById: Map<number, Organization>
  contactById: Map<number, Contact>
  dealById: Map<number, Deal>
}
