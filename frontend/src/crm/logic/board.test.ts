import { describe, expect, test } from 'vitest'
import type { Stage } from '@/crm/types'
import { applyMove, columnFigures, moveCard, placeOf, toColumns, type Move } from './board'
import { deal } from './testData'

const today = '2026-12-18'
const later = '2027-01-15'

const deals = [
  deal(1, { stage: 'new', position: 0, value: 10_000 }),
  deal(2, { stage: 'new', position: 1, value: 20_000 }),
  deal(3, { stage: 'new', position: 2, value: 30_000 }),
  deal(4, { stage: 'new', position: 3, value: 40_000 }),
  deal(5, { stage: 'negotiation', position: 0, value: 50_000, probability: 85 }),
  deal(6, { stage: 'negotiation', position: 1, value: 60_000 }),
  deal(7, { stage: 'won', position: 0, value: 70_000, close_date: '2026-03-01' }),
]

const after = (move: Move) => applyMove(deals, move, today)
const order = (move: Move, stage: Stage = move.stage) => toColumns(after(move))[stage]
const moved = (move: Move) => after(move).find(({ id }) => id === move.id)

test('each column has its deals in order of position', () => {
  expect(toColumns([...deals].reverse())).toEqual({
    new: [1, 2, 3, 4],
    qualified: [],
    proposal: [],
    negotiation: [5, 6],
    won: [7],
    lost: [],
  })
})

describe('moving within a column', () => {
  test('up, down, to the top and to the end', () => {
    expect(order({ id: 3, stage: 'new', index: 1 })).toEqual([1, 3, 2, 4])
    expect(order({ id: 2, stage: 'new', index: 2 })).toEqual([1, 3, 2, 4])
    expect(order({ id: 4, stage: 'new', index: 0 })).toEqual([4, 1, 2, 3])
    expect(order({ id: 1, stage: 'new', index: 3 })).toEqual([2, 3, 4, 1])
  })

  test('changes nothing but positions, so a probability set by hand stays', () => {
    const move: Move = { id: 5, stage: 'negotiation', index: 1 }
    expect(moved(move)).toEqual({ ...deals[4], position: 1 })
    expect(columnFigures(after(move))).toEqual(columnFigures(deals))
  })

  test('to the same place leaves every deal as it was', () => {
    const same = after({ id: 2, stage: 'new', index: 1 })
    expect(same.every((item, i) => item === deals[i])).toBe(true)
  })
})

describe('moving to another column', () => {
  test('goes where it was dropped, and both columns close up', () => {
    expect(order({ id: 2, stage: 'negotiation', index: 1 })).toEqual([5, 2, 6])
    expect(order({ id: 2, stage: 'negotiation', index: 0 })).toEqual([2, 5, 6])
    expect(order({ id: 2, stage: 'negotiation', index: 2 })).toEqual([5, 6, 2])
    expect(order({ id: 2, stage: 'negotiation', index: 1 }, 'new')).toEqual([1, 3, 4])
    expect(after({ id: 2, stage: 'negotiation', index: 1 }).map(({ position }) => position)).toEqual([0, 1, 1, 2, 0, 2, 0])
  })

  test('into an empty column', () => {
    expect(order({ id: 7, stage: 'lost', index: 0 })).toEqual([7])
    expect(order({ id: 7, stage: 'lost', index: 0 }, 'won')).toEqual([])
  })

  test('changes the figures of both columns at once', () => {
    const before = columnFigures(deals)
    expect(before.new).toEqual({ count: 4, value: 100_000, expected: 5_000 })
    expect(before.negotiation).toEqual({ count: 2, value: 110_000, expected: 84_500 })

    const figures = columnFigures(after({ id: 4, stage: 'negotiation', index: 0 }))
    expect(figures.new).toEqual({ count: 3, value: 60_000, expected: 3_000 })
    expect(figures.negotiation).toEqual({ count: 3, value: 150_000, expected: 112_500 })
  })

  test('to Won or Lost fixes the probability, and the close date becomes today', () => {
    expect(moved({ id: 5, stage: 'won', index: 0 })).toMatchObject({ probability: 100, close_date: today })
    expect(moved({ id: 5, stage: 'lost', index: 0 })).toMatchObject({ probability: 0, close_date: today })
    expect(moved({ id: 7, stage: 'lost', index: 0 })).toMatchObject({ probability: 0, close_date: today })
  })

  test("back to open takes the stage's usual probability and keeps the close date", () => {
    expect(moved({ id: 7, stage: 'proposal', index: 0 })).toMatchObject({ probability: 40, close_date: '2026-03-01' })
    expect(moved({ id: 1, stage: 'qualified', index: 0 })).toMatchObject({ probability: 20, close_date: later })
  })
})

test('a deal that has just been deleted leaves the board as it is', () => {
  expect(applyMove(deals, { id: 99, stage: 'won', index: 0 }, today)).toBe(deals)
})

test('moving a card while it is held', () => {
  const columns = toColumns(deals)
  expect(placeOf(columns, 6)).toEqual({ id: 6, stage: 'negotiation', index: 1 })
  const held = moveCard(columns, { id: 6, stage: 'new', index: 2 })
  expect(held.new).toEqual([1, 2, 6, 3, 4])
  expect(held.negotiation).toEqual([5])
  expect(placeOf(held, 6)).toEqual({ id: 6, stage: 'new', index: 2 })
})
