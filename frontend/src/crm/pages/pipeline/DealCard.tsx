import { memo, useCallback, type ComponentProps } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Link } from 'react-router'
import { CloseDate } from '@/crm/components/CloseDate'
import { ProbabilityRing } from '@/crm/pages/pipeline/ProbabilityRing'
import type { Deal } from '@/crm/types'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'

/** What a card shows. It's only drawn again when its deal changes, which keeps dragging smooth with many cards. */
export const CardFace = memo(function CardFace({ deal, organization }: { deal: Deal; organization: string | null }) {
  return (
    <>
      <h3 className="text-[13.5px] leading-[1.3] font-semibold break-words">{deal.name}</h3>
      <p className="mt-px truncate text-[12.5px] text-ink-muted">{organization ?? 'None'}</p>
      <div className="mt-[9px] flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-semibold">{money(deal.value)}</span>
        <span className="flex items-center gap-1.5 font-mono text-[11.5px] font-medium text-ink-muted">
          <ProbabilityRing stage={deal.stage} probability={deal.probability} />
          {deal.probability}%
        </span>
      </div>
      <p className="mt-1.5 flex h-[22px] items-center text-xs text-ink-muted">
        <CloseDate deal={deal} />
      </p>
    </>
  )
})

export const cardClasses = 'block rounded-card bg-panel px-3 pt-[11px] pb-2 shadow-card'

type Place = {
  index: number
  /** How many cards the column has, counting those that aren't drawn. */
  count: number
  /** How far down the column it sits, in pixels. */
  top: number
  /** Tells the column how tall the card turned out to be. */
  measure: (node: HTMLLIElement | null) => void
  onFocus: () => void
}

/** A card in a column. Dragging moves it, and clicking it opens the deal. */
export function DealCard({
  deal,
  organization,
  index,
  count,
  top,
  measure,
  onFocus,
}: ComponentProps<typeof CardFace> & Place) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
  const setRefs = useCallback(
    (node: HTMLLIElement | null) => {
      setNodeRef(node)
      measure(node)
    },
    [setNodeRef, measure],
  )
  return (
    <li
      ref={setRefs}
      data-index={index}
      aria-setsize={count}
      aria-posinset={index + 1}
      style={{ top, transform: CSS.Translate.toString(transform), transition }}
      className="absolute inset-x-0"
      onFocus={onFocus}
    >
      <Link
        ref={setActivatorNodeRef}
        to={`/deals/${deal.id}`}
        draggable={false}
        {...listeners}
        aria-describedby={attributes['aria-describedby']}
        className={cn(cardClasses, 'touch-none outline-offset-0', isDragging && 'bg-track shadow-none *:invisible')}
      >
        <CardFace deal={deal} organization={organization} />
      </Link>
    </li>
  )
}
