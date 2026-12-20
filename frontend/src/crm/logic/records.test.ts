import { expect, test } from 'vitest'
import { byName, nameOf, openDealsFirst } from './records'
import { contact, crm, deal, organization } from './testData'

test('the name of a linked record, or nothing when the link is blank', () => {
  const { organizationById } = crm({ organizations: [organization(1, { name: 'Harbor Logistics' })] })
  expect(nameOf(organizationById, 1)).toBe('Harbor Logistics')
  expect(nameOf(organizationById, null)).toBeNull()
  expect(nameOf(organizationById, 2)).toBeNull()
})

test('names are in order whatever their case or accents', () => {
  const names = ['Zeta', 'éclair', 'alpha', 'Eco 10', 'Eco 9'].map((name, i) => contact(i, null, { name }))
  expect(names.sort(byName).map(({ name }) => name)).toEqual(['alpha', 'éclair', 'Eco 9', 'Eco 10', 'Zeta'])
})

test("a record's open deals come first, soonest to close, then its closed ones, newest first", () => {
  const deals = [
    deal(1, { stage: 'won', close_date: '2026-03-01' }),
    deal(2, { stage: 'new', close_date: '2027-02-01' }),
    deal(3, { stage: 'lost', close_date: '2026-09-01' }),
    deal(4, { stage: 'negotiation', close_date: '2026-12-01' }),
  ]
  expect(openDealsFirst(deals).map(({ id }) => id)).toEqual([4, 2, 3, 1])
})
