import { expect, test } from 'vitest'
import type { Activity, Deal, Stage } from '@/crm/types'
import { funnel } from './funnel'
import { activity, crm, deal } from './testData'

const today = '2026-12-18'
const recently = '2026-10-05'

let nextId = 1
/** A stage change entry. Later days are newer. */
function moved(dealId: number, from: Stage, to: Stage, dayOfMonth: number): Activity {
  return activity(nextId++, {
    type: 'stage_change',
    deal_id: dealId,
    from_stage: from,
    to_stage: to,
    occurred_at: `2026-10-${String(dayOfMonth).padStart(2, '0')}T12:00:00Z`,
  })
}

const flow = (deals: Deal[], activities: Activity[] = []) => funnel(crm({ deals, activities }), today)
const counts = (deals: Deal[], activities?: Activity[]) => flow(deals, activities).map(({ reached }) => reached.count)
const lostCounts = (deals: Deal[], activities?: Activity[]) => flow(deals, activities).map(({ lost }) => lost.count)

test('reach, share, carry-on and losses, worked out by hand', () => {
  const deals = [
    deal(1, { stage: 'new', value: 20_000 }),
    deal(2, { stage: 'proposal', value: 30_000 }),
    deal(3, { stage: 'won', value: 40_000, close_date: recently }),
    deal(4, { stage: 'lost', value: 10_000, close_date: recently }),
  ]
  const entries = [moved(4, 'new', 'qualified', 1), moved(4, 'qualified', 'lost', 5)]
  const nothing = { value: 0, count: 0 }
  expect(flow(deals, entries)).toEqual([
    { stage: 'new', reached: { value: 100_000, count: 4 }, share: 1, carriedOn: 0.8, lost: nothing },
    { stage: 'qualified', reached: { value: 80_000, count: 3 }, share: 0.8, carriedOn: 0.875, lost: { value: 10_000, count: 1 } },
    { stage: 'proposal', reached: { value: 70_000, count: 2 }, share: 0.7, carriedOn: 4 / 7, lost: nothing },
    { stage: 'negotiation', reached: { value: 40_000, count: 1 }, share: 0.4, carriedOn: 1, lost: nothing },
    { stage: 'won', reached: { value: 40_000, count: 1 }, share: 0.4, carriedOn: undefined, lost: nothing },
  ])
})

const lost = deal(1, { stage: 'lost', close_date: recently })

test('a deal lost from Proposal reached Proposal, and was lost there', () => {
  const entries = [moved(1, 'new', 'proposal', 1), moved(1, 'proposal', 'lost', 5)]
  expect(counts([lost], entries)).toEqual([1, 1, 1, 0, 0])
  expect(lostCounts([lost], entries)).toEqual([0, 0, 1, 0, 0])
})

test('a deal lost with no entries, or with none that show an open stage, counts as lost at New', () => {
  expect(lostCounts([lost])).toEqual([1, 0, 0, 0, 0])
  expect(lostCounts([lost], [moved(1, 'won', 'lost', 5)])).toEqual([1, 0, 0, 0, 0])
  expect(counts([lost])).toEqual([1, 0, 0, 0, 0])
})

test('a deal moved from Won to Lost counts as lost at the last open stage it was in', () => {
  const entries = [moved(1, 'new', 'negotiation', 1), moved(1, 'negotiation', 'won', 3), moved(1, 'won', 'lost', 5)]
  expect(counts([lost], entries)).toEqual([1, 1, 1, 1, 0])
  expect(lostCounts([lost], entries)).toEqual([0, 0, 0, 1, 0])
})

test('a reopened deal counts by the stage it is in now', () => {
  const entries = [moved(1, 'proposal', 'lost', 1), moved(1, 'lost', 'qualified', 5)]
  expect(counts([deal(1, { stage: 'qualified' })], entries)).toEqual([1, 1, 0, 0, 0])
  expect(lostCounts([deal(1, { stage: 'qualified' })], entries)).toEqual([0, 0, 0, 0, 0])
  // Then lost again, from where it was reopened.
  const again = [...entries, moved(1, 'qualified', 'lost', 9)]
  expect(lostCounts([lost], again)).toEqual([0, 1, 0, 0, 0])
})

test('deals closed more than 12 months ago are left out, and old open ones are not', () => {
  const deals = [
    deal(1, { stage: 'won', close_date: '2025-12-31' }),
    deal(2, { stage: 'lost', close_date: '2025-12-31' }),
    deal(3, { stage: 'won', close_date: '2026-01-01' }),
    deal(4, { stage: 'qualified', close_date: '2025-06-01' }),
  ]
  expect(counts(deals)).toEqual([2, 2, 1, 1, 1])
})

test('with no deals, every figure is zero and nothing is divided by it', () => {
  for (const stage of flow([])) {
    expect(stage).toMatchObject({ reached: { value: 0, count: 0 }, share: 0, lost: { value: 0, count: 0 } })
    expect(stage.carriedOn).toBeUndefined()
  }
})
