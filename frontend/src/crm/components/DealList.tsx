import { Link } from 'react-router'
import { StageBadge } from '@/crm/components/badges'
import { CloseDate } from '@/crm/components/CloseDate'
import { openDealsFirst } from '@/crm/logic/records'
import type { Deal } from '@/crm/types'
import { money } from '@/lib/format'

/** The deals linked to a record. */
export function DealList({ deals, emptyMessage }: { deals: Deal[]; emptyMessage: string }) {
  if (deals.length === 0) return <p className="text-ink-muted">{emptyMessage}</p>
  return (
    <ul className="grid">
      {openDealsFirst(deals).map((deal) => (
        <li key={deal.id} className="border-t border-line py-2.5 first:border-t-0">
          <div className="flex items-baseline justify-between gap-3">
            <Link to={`/deals/${deal.id}`} className="min-w-0 truncate font-semibold hover:underline">
              {deal.name}
            </Link>
            <span className="font-mono text-[13px] font-semibold">{money(deal.value)}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3 text-[13px]">
            <StageBadge stage={deal.stage} />
            <CloseDate deal={deal} />
          </div>
        </li>
      ))}
    </ul>
  )
}
