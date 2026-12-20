import { Panel } from '@/components/Panel'
import { tintClasses } from '@/components/ui/badge'
import { stageTints } from '@/crm/components/stageColors'
import { expectedRevenue, total } from '@/crm/logic/metrics'
import { OPEN_STAGES, stageName } from '@/crm/logic/stages'
import { useCrm } from '@/crm/queries'
import { count, money } from '@/lib/format'
import { cn } from '@/lib/utils'

/** The value and expected revenue at each open stage. */
export function OpenPipeline() {
  const { deals } = useCrm()
  return (
    <Panel
      title="Open pipeline"
      corner={<p className="text-[13px] leading-6 text-ink-muted">Value and expected</p>}
      className="flex flex-col"
    >
      <ul className="grid flex-1 auto-rows-fr gap-2">
        {OPEN_STAGES.map((stage) => {
          const its = deals.filter((deal) => deal.stage === stage)
          return (
            <li
              key={stage}
              className={cn(
                'flex items-center justify-between gap-2 rounded-card px-3.5 py-[11px]',
                tintClasses[stageTints[stage]],
              )}
            >
              <p className="text-[12.5px]">
                <span className="mr-1 text-sm font-semibold text-ink">{stageName(stage)}</span>{' '}
                <span className="whitespace-nowrap">{count(its.length, 'deal')}</span>
              </p>
              <p className="text-right font-mono text-[11.5px] whitespace-nowrap">
                <span className="block text-sm leading-tight font-semibold text-ink">{money(total(its).value)}</span>
                {money(expectedRevenue(its))} expected
              </p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
