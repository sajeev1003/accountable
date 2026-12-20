/** Each stage's colours (docs/spec.md, Concern 1 and 2.5). */
import type { Tint } from '@/components/ui/badge'
import type { Stage } from '@/crm/types'

/** Pale, for badges and rows. */
export const stageTints: Record<Stage, Tint> = {
  new: 'primary',
  qualified: 'secondary',
  proposal: 'tertiary',
  negotiation: 'info',
  won: 'ink',
  lost: 'alert',
}

/** Solid, with small text on it. White text needs the darker shade of Cerulean and Raspberry. */
export const stageFills: Record<Stage, string> = {
  new: 'bg-primary text-ink',
  qualified: 'bg-secondary text-ink',
  proposal: 'bg-tertiary text-ink',
  negotiation: 'bg-info-text text-on-dark',
  won: 'bg-ink text-on-dark',
  lost: 'bg-alert-text text-on-dark',
}

/** The brand's own colours, for marks with no text on them. */
export const stageStrokes: Record<Stage, string> = {
  new: 'stroke-primary',
  qualified: 'stroke-secondary',
  proposal: 'stroke-tertiary',
  negotiation: 'stroke-info',
  won: 'stroke-ink',
  lost: 'stroke-alert',
}
