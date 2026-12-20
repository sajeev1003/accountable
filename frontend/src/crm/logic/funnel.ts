/** How value moves through the pipeline: how much reached each stage, and how much was lost there (docs/spec.md, 2.7). */
import type { Activity, Crm, Deal, Stage } from '@/crm/types'
import { last12Months, monthOf } from '@/lib/dates'
import { total, type Total } from './metrics'
import { isOpen, OPEN_STAGES } from './stages'

export type FunnelStage = {
  stage: Stage
  /** The deals that got this far, or further. */
  reached: Total
  /** The share of New's value that got this far, from 0 to 1. */
  share: number
  /** The share of this stage's value that carried on to the next. Undefined for Won, and where nothing got this far. */
  carriedOn?: number
  /** The deals that were lost at this stage. */
  lost: Total
}

const path: Stage[] = [...OPEN_STAGES, 'won']

/** Covers the deals that are open, or that were won or lost in the last 12 months. */
export function funnel(crm: Crm, today: string): FunnelStage[] {
  const months = new Set(last12Months(today))
  const deals = crm.deals.filter((deal) => isOpen(deal.stage) || months.has(monthOf(deal.close_date)))
  const lostAt = lastOpenStages(crm.activities)
  const furthest = new Map(deals.map((deal) => [deal, path.indexOf(furthestStage(deal, lostAt))]))

  const reached = path.map((_, i) => total(deals.filter((deal) => furthest.get(deal)! >= i)))
  const started = reached[0]!.value
  return path.map((stage, i) => {
    const { value } = reached[i]!
    const next = reached[i + 1]
    return {
      stage,
      reached: reached[i]!,
      share: started === 0 ? 0 : value / started,
      carriedOn: next && value > 0 ? next.value / value : undefined,
      lost: total(deals.filter((deal) => deal.stage === 'lost' && furthest.get(deal) === i)),
    }
  })
}

/** A lost deal got as far as the last open stage it was in. With no record of one, it counts as lost at New. */
function furthestStage(deal: Deal, lostAt: Map<number, Stage>): Stage {
  return deal.stage === 'lost' ? (lostAt.get(deal.id) ?? 'new') : deal.stage
}

/** The last open stage each deal was in, from its stage change entries. `activities` are newest first. */
function lastOpenStages(activities: Activity[]): Map<number, Stage> {
  const last = new Map<number, Stage>()
  for (const { type, deal_id, from_stage, to_stage } of activities) {
    if (type !== 'stage_change' || deal_id === null || last.has(deal_id)) continue
    const stage = [to_stage, from_stage].find((one) => one !== null && isOpen(one))
    if (stage) last.set(deal_id, stage)
  }
  return last
}
