import { describe, expect, test } from 'vitest'
import type { z } from 'zod'
import { onATurkishComputer } from '@/lib/testLanguage'
import { activitySchema, contactSchema, dealSchema, organizationSchema } from './schemas'
import { contact, deal, organization } from './testData'

/** The message under each field, or an empty object when everything is fine. */
function errors(schema: z.ZodType, values: unknown): Record<string, string> {
  const result = schema.safeParse(values)
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]))
}

describe('an organization', () => {
  const typed = { name: 'Harbor Logistics', website: '', industry: '', notes: '' }
  const check = (values: object, others = [organization(2, { name: 'École Primaire' })]) =>
    errors(organizationSchema(others), { ...typed, ...values })

  test('needs a name', () => {
    expect(check({})).toEqual({})
    expect(check({ name: '   ' })).toEqual({ name: 'Enter a name' })
  })

  test.each(['École Primaire', 'ÉCOLE PRIMAIRE', '  école primaire ', 'E\u0301cole Primaire'])(
    "can't be called %s when one already is",
    (name) => {
      expect(check({ name })).toEqual({ name: 'That organization already exists' })
    },
  )

  test('compares names the way the backend does, so "STRASSE" matches "Straße"', () => {
    expect(check({ name: 'STRASSE BAU' }, [organization(2, { name: 'Straße Bau' })])).toEqual({
      name: 'That organization already exists',
    })
    expect(check({ name: 'Strasbourg Bau' }, [organization(2, { name: 'Straße Bau' })])).toEqual({})
    expect(check({ name: 'SS HOLDINGS' }, [organization(2, { name: 'ẞ Holdings' })])).toEqual({
      name: 'That organization already exists',
    })
  })

  test('compares names the same way on a computer set to Turkish, whose lower case "I" is "ı"', () => {
    onATurkishComputer()
    const others = [organization(2, { name: 'INDIGO IRON' })]
    expect(check({ name: 'indigo iron' }, others)).toEqual({ name: 'That organization already exists' })
    expect(check({ name: 'ındıgo ıron' }, others)).toEqual({})
  })

  test.each([
    ['harborlogistics.example', 'https://harborlogistics.example'],
    [' http://harbor.example/about ', 'http://harbor.example/about'],
    ['', null],
  ])('saves the website "%s" as %s', (website, saved) => {
    expect(organizationSchema([]).parse({ ...typed, website }).website).toBe(saved)
  })

  test.each(['javascript:alert(1)', 'ftp://files.example', 'mailto:dana@harbor.example', 'harbor', 'not a website'])(
    'refuses the website "%s"',
    (website) => {
      expect(check({ website })).toEqual({ website: 'Enter a web address, such as harborlogistics.example' })
    },
  )

  test('saves blank text as none', () => {
    expect(organizationSchema([]).parse({ ...typed, industry: '  ', notes: ' Two sites ' })).toEqual({
      name: 'Harbor Logistics',
      website: null,
      industry: null,
      notes: 'Two sites',
    })
  })
})

describe('a contact', () => {
  const typed = { name: 'Dana Ruiz', email: '', phone: '', job_title: '', organization_id: 1, status: 'lead' }

  test('needs a name and an organization', () => {
    expect(errors(contactSchema(), typed)).toEqual({})
    expect(errors(contactSchema(), { ...typed, name: '', organization_id: null })).toEqual({
      name: 'Enter a name',
      organization_id: 'Choose an organization',
    })
  })

  test("can't have its organization cleared, but a blank one can stay blank", () => {
    const blank = { ...typed, organization_id: null }
    expect(errors(contactSchema(contact(1, 1)), blank)).toEqual({ organization_id: 'Choose an organization' })
    expect(errors(contactSchema(contact(1, null)), blank)).toEqual({})
  })

  test.each(['dana', 'dana@harbor', '@harbor.example', 'da na@harbor.example', 'dana@harbor..example'])(
    'refuses the email "%s"',
    (email) => {
      expect(Object.keys(errors(contactSchema(), { ...typed, email }))).toEqual(['email'])
    },
  )

  test('takes an email address or none', () => {
    expect(contactSchema().parse({ ...typed, email: ' dana@harbor.example ' }).email).toBe('dana@harbor.example')
    expect(contactSchema().parse(typed).email).toBeNull()
  })
})

describe('a deal', () => {
  const typed = {
    name: 'EV chargers ×12',
    organization_id: 1,
    contact_id: 1,
    stage: 'proposal',
    value: '78,000',
    probability: '40',
    close_date: '2027-01-20',
  }

  test('needs a name, an organization, a main contact, a value and a close date', () => {
    expect(errors(dealSchema(), typed)).toEqual({})
    const blank = { ...typed, name: '', organization_id: null, contact_id: null, value: '', close_date: '' }
    expect(errors(dealSchema(), blank)).toEqual({
      name: 'Enter a name',
      organization_id: 'Choose an organization',
      contact_id: 'Choose a main contact',
      value: 'Enter whole dollars, from $0 to $100,000,000',
      close_date: 'Choose a close date',
    })
  })

  test('can keep the links that were left blank by a deleted record', () => {
    const blank = { ...typed, organization_id: null, contact_id: null }
    expect(errors(dealSchema(deal(1, { organization_id: null, contact_id: null })), blank)).toEqual({})
    expect(Object.keys(errors(dealSchema(deal(1)), blank))).toEqual(['organization_id', 'contact_id'])
  })

  test.each([
    ['0', 0],
    ['78000', 78_000],
    ['$78,000', 78_000],
    [' 100,000,000 ', 100_000_000],
  ])('reads the value "%s" as %d', (value, amount) => {
    expect(dealSchema().parse({ ...typed, value }).value).toBe(amount)
  })

  test.each(['', '-1', '99.50', '1e3', 'lots', '100,000,001'])('refuses the value "%s"', (value) => {
    expect(errors(dealSchema(), { ...typed, value })).toEqual({
      value: 'Enter whole dollars, from $0 to $100,000,000',
    })
  })

  test.each(['', '-1', '33.3', '101'])('refuses the probability "%s"', (probability) => {
    expect(errors(dealSchema(), { ...typed, probability })).toEqual({
      probability: 'Enter a whole number from 0 to 100',
    })
  })
})

describe('an activity', () => {
  const typed = { type: 'call', description: 'Intro call', day: '2026-12-18', time: '09:30', follow_up_date: '' }

  test('needs a description, a date and a time', () => {
    expect(activitySchema.parse(typed).follow_up_date).toBeNull()
    expect(errors(activitySchema, { ...typed, description: ' ', day: '', time: '' })).toEqual({
      description: 'Enter a description',
      day: 'Enter the date and time it happened',
      time: 'Enter the date and time it happened',
    })
  })

  test('has a description of up to 2,000 characters', () => {
    expect(errors(activitySchema, { ...typed, description: 'x'.repeat(2000) })).toEqual({})
    expect(errors(activitySchema, { ...typed, description: 'x'.repeat(2001) })).toEqual({
      description: 'Keep it to 2,000 characters or fewer',
    })
  })
})
