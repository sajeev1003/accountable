import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { stageFills } from '@/crm/components/stageColors'
import { funnel, type FunnelStage } from '@/crm/logic/funnel'
import { stageName } from '@/crm/logic/stages'
import { useCrm } from '@/crm/queries'
import { useToday } from '@/lib/dates'
import { count, money, moneyShort, percent } from '@/lib/format'
import { cn } from '@/lib/utils'

/** The height of New's block. The others are in proportion to it. */
const HEIGHT = 130
/** A block shorter than this has its share written above it, because it doesn't fit inside. */
const ROOM_FOR_SHARE = 32

/** The sales funnel: a block for each stage, sized by the value that reached it, joined by tapering bands. */
export function FlowBand() {
  const crm = useCrm()
  const stages = funnel(crm, useToday())
  return (
    <Panel
      title="How value moves through the pipeline"
      note="Open deals, and deals won or lost in the last 12 months. Between stages: the share that carried on, and the value lost there."
      className="pb-6"
    >
      {crm.deals.length === 0 ? (
        <EmptyState message="No deals yet. Add an organization and a contact, then start a deal with them.">
          <Link to="/organizations" className="font-medium text-info-text hover:underline">
            Go to organizations
          </Link>
        </EmptyState>
      ) : stages[0]!.reached.count === 0 ? (
        // There are deals, but they all closed more than 12 months ago.
        <EmptyState message="No open deals, and none won or lost in the last 12 months. Start a new deal on the pipeline.">
          <Link to="/pipeline" className="font-medium text-info-text hover:underline">
            Go to the pipeline
          </Link>
        </EmptyState>
      ) : (
        <ol className="mt-4 flex">
          {stages.map((stage, i) => (
            <Block key={stage.stage} {...stage} next={stages[i + 1]} />
          ))}
        </ol>
      )}
    </Panel>
  )
}

function Block({ stage, reached, share, carriedOn, lost, next }: FunnelStage & { next?: FunnelStage }) {
  const height = Math.max(share * HEIGHT, 2)
  const inside = height >= ROOM_FOR_SHARE
  return (
    <li
      className={cn(
        'grid min-w-0 [--block:150px] max-[1400px]:[--block:124px]',
        next ? 'flex-1 grid-cols-[var(--block)_minmax(0,1fr)]' : 'w-(--block) shrink-0',
      )}
    >
      <div style={{ height: HEIGHT }} className="flex flex-col justify-center font-mono text-[12.5px] font-semibold">
        <div
          style={{ height }}
          className={cn('relative', stageFills[stage], inside ? 'rounded-card px-3.5 pt-2' : 'rounded-[3px]')}
        >
          <span className={cn(!inside && 'absolute bottom-full left-0 pb-1 text-ink')}>{percent(share)}</span>
        </div>
      </div>
      {next && (
        <div className="relative grid place-items-center">
          <Band from={share} to={next.share} />
          {carriedOn !== undefined && (
            <span className="relative rounded-full bg-panel px-3 py-1 font-mono text-[13px] leading-[18px] font-semibold">
              {percent(carriedOn)}
              <span className="sr-only"> carried on to {stageName(next.stage)}</span>
            </span>
          )}
        </div>
      )}
      <div className="mt-3.5 grid gap-0.5">
        <h3 className="font-semibold">{stageName(stage)}</h3>
        <p className="font-mono text-[15px] leading-tight font-semibold">{money(reached.value)}</p>
        <p className="text-xs text-ink-muted">{count(reached.count, 'deal')}</p>
      </div>
      {next && (
        <p
          className={cn(
            'mt-[15px] text-center font-mono text-xs font-semibold whitespace-nowrap',
            lost.count > 0 ? 'text-alert-text' : 'text-ink-muted',
          )}
        >
          {moneyShort(lost.value)} lost
        </p>
      )}
    </li>
  )
}

/** The band between two blocks, as tall as each of them where they meet. */
function Band({ from, to }: { from: number; to: number }) {
  const edge = (share: number, side: -1 | 1) => 50 + side * share * 50
  const points = [
    [0, edge(from, -1)],
    [100, edge(to, -1)],
    [100, edge(to, 1)],
    [0, edge(from, 1)],
  ]
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute size-full fill-track">
      <polygon points={points.join(' ')} />
    </svg>
  )
}
