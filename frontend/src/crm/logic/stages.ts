import type { Deal, Stage } from '@/crm/types'

/** The pipeline's stages in order, with each one's usual probability of close. */
export const STAGES: { key: Stage; name: string; probability: number }[] = [
  { key: 'new', name: 'New', probability: 5 },
  { key: 'qualified', name: 'Qualified', probability: 20 },
  { key: 'proposal', name: 'Proposal', probability: 40 },
  { key: 'negotiation', name: 'Negotiation', probability: 70 },
  { key: 'won', name: 'Won', probability: 100 },
  { key: 'lost', name: 'Lost', probability: 0 },
]

export const OPEN_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation']

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage)
}

export function stageName(stage: Stage): string {
  return STAGES[stageOrder(stage)]!.name
}

export function stageOrder(stage: Stage): number {
  return STAGES.findIndex((other) => other.key === stage)
}

export function usualProbability(stage: Stage): number {
  return STAGES[stageOrder(stage)]!.probability
}

/** An open deal is late when its close date is before today. */
export function isLate(deal: Pick<Deal, 'stage' | 'close_date'>, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date < today
}
