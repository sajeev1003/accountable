import { describe, expect, test } from 'vitest'
import { money } from '@/lib/format'
import { expectedRevenue, monthlyResults, openDeals, total, winRate, wonDeals } from './metrics'
import { deal } from './testData'

const deals = [
  deal(1, { stage: 'new', value: 96_000 }),
  deal(2, { stage: 'proposal', value: 78_000 }),
  deal(3, { stage: 'negotiation', value: 48_000, probability: 85 }),
  deal(4, { stage: 'won', value: 35_000 }),
  deal(5, { stage: 'lost', value: 22_000 }),
]

describe('open pipeline', () => {
  test('counts every deal that is not won or lost', () => {
    expect(total(openDeals(deals))).toEqual({ value: 222_000, count: 3 })
  })

  test('is nothing with no deals', () => {
    expect(total(openDeals([]))).toEqual({ value: 0, count: 0 })
  })
})

test('revenue won counts only won deals', () => {
  expect(total(wonDeals(deals))).toEqual({ value: 35_000, count: 1 })
})

describe('expected revenue', () => {
  test('is each value times its probability', () => {
    // 4,800 + 31,200 + 40,800
    expect(expectedRevenue(openDeals(deals))).toBe(76_800)
  })

  test('counts Won in full and Lost as nothing', () => {
    expect(expectedRevenue([deals[3]!, deals[4]!])).toBe(35_000)
  })

  test('is rounded once, after adding up', () => {
    // Each is $0.35 on its own, which would round to $0 three times over.
    const small = [1, 2, 3].map((id) => deal(id, { stage: 'negotiation', value: 1, probability: 35 }))
    expect(money(expectedRevenue(small))).toBe('$1')
    expect(money(expectedRevenue(small.slice(0, 1)))).toBe('$0')
  })
})

describe('the last 12 months', () => {
  const today = '2026-12-18'
  const closed = [
    deal(1, { stage: 'won', value: 35_000, close_date: '2026-12-01' }),
    deal(2, { stage: 'won', value: 96_000, close_date: '2026-12-18' }),
    deal(3, { stage: 'lost', value: 22_000, close_date: '2026-12-02' }),
    deal(4, { stage: 'won', value: 12_000, close_date: '2026-11-30' }),
    deal(5, { stage: 'won', value: 40_000, close_date: '2026-01-01' }),
    // Too long ago
    deal(6, { stage: 'won', value: 500_000, close_date: '2025-12-31' }),
    deal(7, { stage: 'lost', value: 500_000, close_date: '2025-12-18' }),
    // Still open, so its close date is only expected
    deal(8, { stage: 'negotiation', value: 500_000, close_date: '2026-12-10' }),
  ]
  const nothing = { value: 0, count: 0 }

  test('each deal counts in the month it closed, this month and the 11 before it', () => {
    const months = monthlyResults(closed, today)
    expect(months.map(({ month }) => month)).toEqual([
      '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
      '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
    ])
    expect(months[0]).toEqual({ month: '2026-01', won: { value: 40_000, count: 1 }, lost: nothing })
    expect(months[1]).toEqual({ month: '2026-02', won: nothing, lost: nothing })
    expect(months[10]).toEqual({ month: '2026-11', won: { value: 12_000, count: 1 }, lost: nothing })
    expect(months[11]).toEqual({
      month: '2026-12',
      won: { value: 131_000, count: 2 },
      lost: { value: 22_000, count: 1 },
    })
  })

  test('the win rate is won out of won and lost', () => {
    expect(winRate(monthlyResults(closed, today))).toBe(4 / 5)
    expect(winRate(monthlyResults([closed[2]!], today))).toBe(0)
  })

  test('there is no win rate when nothing has closed', () => {
    expect(winRate(monthlyResults([], today))).toBeUndefined()
    expect(winRate(monthlyResults([closed[5]!, closed[7]!], today))).toBeUndefined()
  })
})
