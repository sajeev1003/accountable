/**
 * The rules each form checks before it sends anything, with the same messages the backend gives.
 * Every form field holds what was typed, and the schema turns it into what the API takes.
 */
import { z } from 'zod'
import type { Contact, Deal, LoggedType, Organization, Stage, Status } from '@/crm/types'
import { folded } from '@/lib/search'

export const MAX_VALUE = 100_000_000
export const MAX_DESCRIPTION = 2000

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/
const WEB_ADDRESS = /^https?:\/\/[^\s/?#@:.]+(\.[^\s/?#@:.]+)+(:\d{1,5})?([/?#]\S*)?$/i

const name = z.string().trim().min(1, 'Enter a name')
const optionalText = z
  .string()
  .trim()
  .transform((text) => text || null)

/** A link is required, unless it was left blank by a deleted record and is still blank. */
function link(message: string, canStayBlank: boolean) {
  return z
    .number()
    .nullable()
    .refine((id) => id !== null || canStayBlank, message)
}

function wholeNumber(max: number, message: string) {
  return z
    .string()
    .transform((typed) => typed.replace(/[$,%\s]/g, ''))
    .refine((digits) => /^\d+$/.test(digits) && Number(digits) <= max, message)
    .transform(Number)
}

/** A name as the backend compares it, so "STRASSE" and "Straße" are the same name. */
function sameName(text: string): string {
  return folded(text.trim())
}

/** `others` are the organizations whose names are taken, so it leaves out the one being edited. */
export function organizationSchema(others: Organization[]) {
  const taken = new Set(others.map((other) => sameName(other.name)))
  return z.object({
    name: name.refine((typed) => !taken.has(sameName(typed)), 'That organization already exists'),
    website: z
      .string()
      .trim()
      .transform((typed) => (typed === '' || /^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`))
      .refine(
        (address) => address === '' || WEB_ADDRESS.test(address),
        'Enter a web address, such as harborlogistics.example',
      )
      .transform((address) => address || null),
    industry: optionalText,
    notes: optionalText,
  })
}

/** `contact` is the one being edited, if there is one. */
export function contactSchema(contact?: Contact) {
  return z.object({
    name,
    email: optionalText.refine(
      (typed) => typed === null || EMAIL.test(typed),
      'Enter an email address, such as dana@harborlogistics.example',
    ),
    phone: optionalText,
    job_title: optionalText,
    organization_id: link('Choose an organization', contact?.organization_id === null),
    status: z.enum(['lead', 'qualified', 'customer'] satisfies Status[]),
  })
}

/** `deal` is the one being edited, if there is one. */
export function dealSchema(deal?: Deal) {
  return z.object({
    name,
    organization_id: link('Choose an organization', deal?.organization_id === null),
    contact_id: link('Choose a main contact', deal?.contact_id === null),
    stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] satisfies Stage[]),
    value: wholeNumber(MAX_VALUE, 'Enter whole dollars, from $0 to $100,000,000'),
    probability: wholeNumber(100, 'Enter a whole number from 0 to 100'),
    close_date: z.string().min(1, 'Choose a close date'),
  })
}

export const activitySchema = z.object({
  type: z.enum(['note', 'call', 'email'] satisfies LoggedType[]),
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description')
    .max(MAX_DESCRIPTION, 'Keep it to 2,000 characters or fewer'),
  day: z.string().min(1, 'Enter the date and time it happened'),
  time: z.string().min(1, 'Enter the date and time it happened'),
  follow_up_date: z.string().transform((day) => day || null),
})
