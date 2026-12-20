import { expect, test } from 'vitest'
import { contactRows, dealRows, organizationRows } from './rows'
import { activity, contact, crm, deal, organization } from './testData'

const records = crm({
  organizations: [organization(1, { name: 'Harbor Logistics' }), organization(2)],
  contacts: [contact(1, 1, { name: 'Dana Ruiz' }), contact(2, 1), contact(3, null)],
  deals: [
    deal(1, { value: 96_000 }),
    deal(2, { value: 48_000, stage: 'negotiation', probability: 85 }),
    deal(3, { value: 35_000, stage: 'won' }),
    deal(4, { value: 22_000, stage: 'lost' }),
    deal(5, { value: 8_000, organization_id: null, contact_id: null }),
  ],
  activities: [
    activity(1, { contact_id: 1, occurred_at: '2026-12-01T09:00:00Z' }),
    activity(2, { deal_id: 2, occurred_at: '2026-12-05T09:00:00Z' }),
  ],
})

test('an organization counts its contacts and its open deals', () => {
  const [harbor, other] = organizationRows(records)
  expect(harbor).toMatchObject({ contacts: 2, openDeals: 2, openPipeline: 144_000 })
  expect(other).toMatchObject({ contacts: 0, openDeals: 0, openPipeline: 0 })
})

test("a contact has their organization and their timeline's newest date, deals included", () => {
  const [dana, second, third] = contactRows(records)
  expect(dana).toMatchObject({ organization: 'Harbor Logistics', lastActivity: '2026-12-05T09:00:00Z' })
  expect(second).toMatchObject({ organization: 'Harbor Logistics', lastActivity: null })
  expect(third).toMatchObject({ organization: null, lastActivity: null })
})

test('a deal has the names of its links, and its expected revenue', () => {
  const rows = dealRows(records)
  expect(rows[1]).toMatchObject({
    organization: 'Harbor Logistics',
    contact: 'Dana Ruiz',
    stageName: 'Negotiation',
    stageOrder: 3,
    expected: 40_800,
  })
  expect(rows[4]).toMatchObject({ organization: null, contact: null })
  expect(rows.map((row) => row.expected)).toEqual([4_800, 40_800, 35_000, 0, 400])
})
