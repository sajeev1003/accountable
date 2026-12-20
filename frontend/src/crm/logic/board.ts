/** The pipeline board: which cards are in each column, in what order, and what a move does to them. */
import type { Deal, Stage } from '@/crm/types'
import { expectedRevenue, total } from './metrics'
import { isOpen, STAGES, usualProbability } from './stages'

/** `index` is the place in the column, counted without the card itself. The first place is 0. */
export type Move = { id: number; stage: Stage; index: number }

/** The ids of the deals in each column, from top to bottom. */
export type Columns = Record<Stage, number[]>

export function toColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map(({ key }) => [key, [] as number[]])) as Columns
  for (const deal of [...deals].sort((a, b) => a.position - b.position || a.id - b.id)) columns[deal.stage].push(deal.id)
  return columns
}

export function placeOf(columns: Columns, id: number): Move {
  for (const { key } of STAGES) {
    const index = columns[key].indexOf(id)
    if (index >= 0) return { id, stage: key, index }
  }
  throw new Error(`Deal ${id} isn't on the board`)
}

export function moveCard(columns: Columns, { id, stage, index }: Move): Columns {
  const from = placeOf(columns, id).stage
  const without = columns[from].filter((other) => other !== id)
  const target = from === stage ? without : columns[stage]
  return { ...columns, [from]: without, [stage]: [...target.slice(0, index), id, ...target.slice(index)] }
}

/** The deals as they will be once the move is saved, following the same rules as the backend (docs/spec.md, 1.2). */
export function applyMove(deals: Deal[], move: Move, today: string): Deal[] {
  if (!deals.some((deal) => deal.id === move.id)) return deals
  const columns = moveCard(toColumns(deals), move)
  const positions = new Map(STAGES.flatMap(({ key }) => columns[key].map((id, position) => [id, position] as const)))
  return deals.map((deal) => {
    const position = positions.get(deal.id)!
    if (deal.id === move.id && deal.stage !== move.stage) {
      return {
        ...deal,
        position,
        stage: move.stage,
        probability: usualProbability(move.stage),
        close_date: isOpen(move.stage) ? deal.close_date : today,
      }
    }
    // A card that hasn't changed stays the same object, so it isn't drawn again.
    return deal.position === position ? deal : { ...deal, position }
  })
}

export type ColumnFigures = { count: number; value: number; expected: number }

export function columnFigures(deals: Deal[]): Record<Stage, ColumnFigures> {
  return Object.fromEntries(
    STAGES.map(({ key }) => {
      const its = deals.filter((deal) => deal.stage === key)
      return [key, { ...total(its), expected: expectedRevenue(its) }]
    }),
  ) as Record<Stage, ColumnFigures>
}
