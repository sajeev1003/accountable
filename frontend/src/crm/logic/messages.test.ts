import { describe, expect, test } from 'vitest'
import type { SavedDeal } from '@/crm/types'
import {
  activityDeleteWarning,
  contactDeleteWarning,
  dealDeleteWarning,
  followUpLine,
  greeting,
  movedMessage,
  organizationDeleteWarning,
  placeName,
  savedDealMessage,
} from './messages'
import { activity, contact, crm, deal, organization } from './testData'

describe('deleting an organization', () => {
  const warning = (contacts: number, deals: number) =>
    organizationDeleteWarning(
      crm({
        organizations: [organization(1), organization(2)],
        contacts: [contact(99, 2), ...Array.from({ length: contacts }, (_, i) => contact(i + 1, 1))],
        deals: [deal(99, { organization_id: 2 }), ...Array.from({ length: deals }, (_, i) => deal(i + 1))],
      }),
      organization(1),
    )

  test('says what will be kept', () => {
    expect(warning(4, 3)).toBe(
      "Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone.",
    )
    expect(warning(1, 1)).toBe("Its 1 contact and 1 deal will be kept, with no organization. This can't be undone.")
    expect(warning(0, 2)).toBe("Its 2 deals will be kept, with no organization. This can't be undone.")
    expect(warning(1, 0)).toBe("Its 1 contact will be kept, with no organization. This can't be undone.")
    expect(warning(0, 0)).toBe("It has no contacts or deals. This can't be undone.")
  })
})

describe('deleting a contact', () => {
  const warning = (deals: number, activities: number) =>
    contactDeleteWarning(
      crm({
        contacts: [contact(1, 1), contact(2, 1)],
        deals: [deal(99, { contact_id: 2 }), ...Array.from({ length: deals }, (_, i) => deal(i + 1))],
        activities: [
          activity(99, { contact_id: 2 }),
          activity(98, { deal_id: 99 }),
          activity(97, { deal_id: 1 }),
          ...Array.from({ length: activities }, (_, i) => activity(i + 1, { contact_id: 1 })),
        ],
      }),
      contact(1, 1),
    )

  test("says what will be kept and deleted, and leaves out the deals' own activities", () => {
    expect(warning(2, 5)).toBe(
      "Their 2 deals will be kept, with no main contact. The 5 activities logged on them will be deleted. This can't be undone.",
    )
    expect(warning(1, 1)).toBe(
      "Their 1 deal will be kept, with no main contact. The 1 activity logged on them will be deleted. This can't be undone.",
    )
    expect(warning(0, 3)).toBe("The 3 activities logged on them will be deleted. This can't be undone.")
    expect(warning(0, 0)).toBe("They have no deals or activities. This can't be undone.")
  })
})

describe('deleting a deal or an activity', () => {
  test('says how many activities go with a deal', () => {
    const warning = (activities: number) =>
      dealDeleteWarning(
        crm({
          deals: [deal(1)],
          activities: Array.from({ length: activities }, (_, i) => activity(i + 1, { deal_id: 1 })),
        }),
        deal(1),
      )
    expect(warning(7)).toBe("Its 7 activities, stage changes included, will be deleted. This can't be undone.")
    expect(warning(1)).toBe("Its 1 activity, stage changes included, will be deleted. This can't be undone.")
    expect(warning(0)).toBe("It has no activities. This can't be undone.")
  })

  test('mentions a follow-up still to do', () => {
    expect(activityDeleteWarning(activity(1))).toBe("This can't be undone.")
    expect(activityDeleteWarning(activity(1, { follow_up_date: '2026-12-21' }))).toBe(
      "Its follow-up will go too. This can't be undone.",
    )
    expect(activityDeleteWarning(activity(1, { follow_up_date: '2026-12-21', done: true }))).toBe(
      "This can't be undone.",
    )
  })
})

describe('moving a deal', () => {
  const saved = (values: Partial<SavedDeal>): SavedDeal => ({ ...deal(1), new_customer: null, ...values })
  const dana = { id: 1, name: 'Dana Ruiz' }

  test('names everything that changed', () => {
    expect(movedMessage(saved({ stage: 'negotiation' }))).toBe('Moved to Negotiation.')
    expect(movedMessage(saved({ stage: 'won', close_date: '2026-12-18', new_customer: dana }))).toBe(
      'Moved to Won. Dana Ruiz is now a customer. The close date is now Dec 18, 2026.',
    )
    expect(movedMessage(saved({ stage: 'lost', close_date: '2026-12-18' }))).toBe(
      'Moved to Lost. The close date is now Dec 18, 2026.',
    )
  })

  test('from the form, says it was saved first', () => {
    const solar = { name: 'Rooftop solar 180 kW' }
    expect(savedDealMessage(saved({ ...solar, stage: 'proposal' }), 'proposal')).toBe('Rooftop solar 180 kW saved.')
    expect(savedDealMessage(saved({ ...solar, stage: 'proposal' }), 'new')).toBe(
      'Rooftop solar 180 kW saved. Moved to Proposal.',
    )
    expect(savedDealMessage(saved({ ...solar, stage: 'won', new_customer: dana }))).toBe(
      'Rooftop solar 180 kW added. Dana Ruiz is now a customer.',
    )
  })
})

describe("the dashboard's line about follow-ups", () => {
  const line = (overdue: number, dueToday: number) => {
    const parts = followUpLine(overdue, dueToday)
    return `${parts.before}${parts.overdue}${parts.after}`
  }

  test('has a wording for each case', () => {
    expect(line(6, 2)).toBe('You have 6 overdue follow-ups and 2 due today.')
    expect(line(1, 1)).toBe('You have 1 overdue follow-up and 1 due today.')
    expect(line(3, 0)).toBe('You have 3 overdue follow-ups and none due today.')
    expect(line(0, 2)).toBe('Nothing is overdue. You have 2 follow-ups due today.')
    expect(line(0, 1)).toBe('Nothing is overdue. You have 1 follow-up due today.')
    expect(line(0, 0)).toBe('Nothing is overdue or due today.')
  })

  test('marks the overdue part, for bold', () => {
    expect(followUpLine(6, 2).overdue).toBe('6 overdue follow-ups')
  })

  test('writes both counts with commas in every wording', () => {
    expect(line(1234, 1500)).toBe('You have 1,234 overdue follow-ups and 1,500 due today.')
    expect(line(1234, 0)).toBe('You have 1,234 overdue follow-ups and none due today.')
    expect(line(0, 1500)).toBe('Nothing is overdue. You have 1,500 follow-ups due today.')
  })
})

test("a card's place on the board counts from 1, with commas", () => {
  expect(placeName('qualified', 1)).toBe('place 2 in Qualified')
  expect(placeName('won', 1233)).toBe('place 1,234 in Won')
})

test.each([
  [0, 'morning'],
  [11, 'morning'],
  [12, 'afternoon'],
  [17, 'afternoon'],
  [18, 'evening'],
  [23, 'evening'],
])("at %d o'clock it says good %s", (hour, time) => {
  expect(greeting(hour)).toBe(`Good ${time}. Here's where sales stand.`)
})
