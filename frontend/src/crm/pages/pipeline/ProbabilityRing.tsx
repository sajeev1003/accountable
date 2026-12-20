import { stageStrokes } from '@/crm/components/stageColors'
import type { Stage } from '@/crm/types'
import { cn } from '@/lib/utils'

const RADIUS = 6
const LENGTH = 2 * Math.PI * RADIUS

/** How likely a deal is to close, as a small ring in its stage's colour. The percentage is written beside it. */
export function ProbabilityRing({ stage, probability }: { stage: Stage; probability: number }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 -rotate-90 fill-none" strokeWidth={3}>
      <circle cx={8} cy={8} r={RADIUS} className="stroke-track" />
      <circle
        cx={8}
        cy={8}
        r={RADIUS}
        strokeDasharray={`${(LENGTH * probability) / 100} ${LENGTH}`}
        className={cn(stageStrokes[stage], probability === 0 && 'hidden')}
      />
    </svg>
  )
}
