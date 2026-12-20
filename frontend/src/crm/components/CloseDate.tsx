import { LateBadge } from '@/crm/components/badges'
import { isLate } from '@/crm/logic/stages'
import type { Deal } from '@/crm/types'
import { formatDay, useToday } from '@/lib/dates'
import { cn } from '@/lib/utils'

/** A deal's close date, with a Late badge if it has passed while the deal is open. */
export function CloseDate({ deal }: { deal: Pick<Deal, 'stage' | 'close_date'> }) {
  const late = isLate(deal, useToday())
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cn(late && 'font-semibold text-alert-text')}>{formatDay(deal.close_date)}</span>
      {late && <LateBadge />}
    </span>
  )
}
