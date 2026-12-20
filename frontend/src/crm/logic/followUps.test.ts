import { describe, expect, test } from 'vitest'
import { addDays } from '@/lib/dates'
import { firstFollowUps, followUps, isOverdue } from './followUps'
import { activity, contact, crm, deal, organization } from './testData'

const today = '2026-12-18'

/** Follow-ups due this many days from today. Their ids are 1, 2, 3 and so on. */
function due(...days: number[]) {
  const activities = days.map((fromToday, i) =>
    activity(i + 1, { contact_id: 1, follow_up_date: addDays(today, fromToday) }),
  )
  return followUps(crm({ organizations: [organization(1)], contacts: [contact(1, 1)], activities }), today)
}

const lateness = (list: { daysLate: number }[]) => list.map(({ daysLate }) => daysLate)

test('follow-ups are in date order: overdue, today, then the next 14 days', () => {
  const list = due(3, 0, -6, 14, -1, 1)
  expect(list.map(({ due: day }) => day)).toEqual([
    '2026-12-12', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21', '2027-01-01',
  ])
  expect(lateness(list)).toEqual([6, 1, 0, -1, -3, -14])
  expect(list.filter(isOverdue)).toHaveLength(2)
})

test('ones that are done, have no date or are due after day 14 are left out', () => {
  const activities = [
    activity(1, { contact_id: 1, follow_up_date: addDays(today, -2), done: true }),
    activity(2, { contact_id: 1 }),
    activity(3, { contact_id: 1, follow_up_date: addDays(today, 15) }),
    activity(4, { deal_id: 1, follow_up_date: addDays(today, 14) }),
  ]
  const list = followUps(crm({ contacts: [contact(1, 1)], deals: [deal(1)], activities }), today)
  expect(list.map(({ activity: { id } }) => id)).toEqual([4])
  expect(list[0]!.on).toEqual({ kind: 'deal', id: 1, name: 'Deal 1' })
})

describe('the 6 the dashboard starts with', () => {
  const first = (...days: number[]) => lateness(firstFollowUps(due(...days)))

  test('with the sample data: 3 overdue, 2 today and 1 upcoming', () => {
    expect(first(-1, -2, -3, -4, -5, -6, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8)).toEqual([6, 5, 4, 0, 0, -1])
  })

  test('with few overdue, more upcoming ones show', () => {
    expect(first(-1, 0, 0, 1, 2, 3, 4)).toEqual([1, 0, 0, -1, -2, -3])
    expect(first(1, 2, 3, 4, 5, 6, 7)).toEqual([-1, -2, -3, -4, -5, -6])
  })

  test('with none due today, more upcoming ones show', () => {
    expect(first(-1, -2, -3, -4, 5, 6, 7, 8)).toEqual([4, 3, 2, -5, -6, -7])
  })

  test('with few upcoming, more overdue ones fill the space', () => {
    expect(first(-1, -2, -3, -4, -5, -6, 0, 0)).toEqual([6, 5, 4, 3, 0, 0])
    expect(first(-1, -2, -3, -4, -5, -6, -7, 3)).toEqual([7, 6, 5, 4, 3, -3])
  })

  test('more than 3 due today still leaves room for 3 overdue', () => {
    expect(first(-1, -2, -3, -4, 0, 0, 0, 0, 0, 2)).toEqual([4, 3, 2, 0, 0, 0])
  })

  test('only overdue ones', () => {
    expect(first(-1, -2, -3, -4, -5, -6, -7, -8)).toEqual([8, 7, 6, 5, 4, 3])
  })

  test('fewer than 6 in all, or none', () => {
    expect(first(-1, 0, 5)).toEqual([1, 0, -5])
    expect(first()).toEqual([])
  })
})
