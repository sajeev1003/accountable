import { useMemo, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import { PlusIcon } from 'lucide-react'
import { stageFills } from '@/crm/components/stageColors'
import type { ColumnFigures } from '@/crm/logic/board'
import { nameOf } from '@/crm/logic/records'
import { stageName } from '@/crm/logic/stages'
import { DealCard } from '@/crm/pages/pipeline/DealCard'
import type { ColumnData } from '@/crm/pages/pipeline/keyboard'
import type { Deal, Organization, Stage } from '@/crm/types'
import { money, moneyShort, number } from '@/lib/format'
import { cn } from '@/lib/utils'

// The headers are arrows that form one band, flat at its two ends.
const shapes: Partial<Record<Stage, string>> = {
  new: 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)',
  lost: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 10px 50%)',
}
const arrow = 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 10px 50%)'

/** One stage of the pipeline: its header and figures, then its cards. */
export function Column({
  stage,
  dealIds,
  heldId,
  dealById,
  organizationById,
  figures,
  onAdd,
}: {
  stage: Stage
  dealIds: number[]
  /** The card being dragged, whichever column it's in. */
  heldId: number | undefined
  dealById: Map<number, Deal>
  organizationById: Map<number, Organization>
  figures: ColumnFigures
  onAdd: () => void
}) {
  const data: ColumnData = useMemo(() => ({ stage, dealIds }), [stage, dealIds])
  const { setNodeRef } = useDroppable({ id: stage, data })
  const name = stageName(stage)
  return (
    <section ref={setNodeRef} aria-label={name} className="row-span-3 grid min-h-0 min-w-0 grid-rows-subgrid">
      <header
        style={{ clipPath: shapes[stage] ?? arrow }}
        className={cn(
          'flex h-11 items-center gap-2 pr-5 pl-[22px]',
          stage === 'new' && 'rounded-l-control pl-3.5',
          stage === 'lost' && 'rounded-r-control pr-2.5',
          stageFills[stage],
        )}
      >
        <h2 className="truncate font-semibold">{name}</h2>
        <span className="font-mono text-xs font-semibold">{number(figures.count)}</span>
        <button
          type="button"
          aria-label={`Add deal to ${name}`}
          title="Add deal"
          onClick={onAdd}
          className="ml-auto grid size-7 shrink-0 place-items-center rounded-lg outline-offset-0 hover:bg-on-dark/25 focus-visible:outline-current"
        >
          <PlusIcon className="size-[17px]" />
        </button>
      </header>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-1 pt-2.5 pb-2 font-mono max-[1400px]:flex-col">
        <span className="text-[14.5px] font-semibold tracking-[-0.01em]">{money(figures.value)}</span>
        <span className="text-[11.5px] text-ink-muted">{moneyShort(figures.expected)} expected</span>
      </div>
      <SortableContext id={stage} items={dealIds} strategy={verticalListSortingStrategy}>
        <Cards
          label={`${name} deals`}
          dealIds={dealIds}
          heldId={heldId}
          dealById={dealById}
          organizationById={organizationById}
        />
      </SortableContext>
    </section>
  )
}

/** The usual height of a card, until it's drawn and measured. */
const CARD_HEIGHT = 113

/**
 * The cards of one column, which scrolls on its own. Only the cards in view and a few around them are drawn, because
 * dragging stutters with hundreds of them.
 */
function Cards({
  label,
  dealIds,
  heldId,
  dealById,
  organizationById,
}: {
  label: string
  dealIds: number[]
  heldId: number | undefined
  dealById: Map<number, Deal>
  organizationById: Map<number, Organization>
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [focusedId, setFocusedId] = useState<number>()
  const virtualizer = useVirtualizer({
    count: dealIds.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => CARD_HEIGHT,
    getItemKey: (index) => dealIds[index]!,
    gap: 8,
    paddingEnd: 16,
    overscan: 4,
    useFlushSync: false,
    // The held card and the one with the focus stay drawn when they're scrolled out of view.
    rangeExtractor: (range) => {
      const kept = [heldId, focusedId].map((id) => (id === undefined ? -1 : dealIds.indexOf(id)))
      const drawn = new Set([...defaultRangeExtractor(range), ...kept.filter((index) => index >= 0)])
      return [...drawn].sort((a, b) => a - b)
    },
  })
  return (
    // The scrollbar sits in the gap beside the column, so the cards are as wide as their header.
    <div
      ref={scroller}
      className="scrollbar-slim -mr-2 -ml-0.5 min-h-0 overflow-x-hidden overflow-y-auto px-0.5 pt-1 [scrollbar-gutter:stable]"
    >
      <ul
        aria-label={label}
        className="relative"
        style={{ height: virtualizer.getTotalSize() }}
        onBlur={() => setFocusedId(undefined)}
      >
        {virtualizer.getVirtualItems().map(({ index, start }) => {
          const deal = dealById.get(dealIds[index]!)
          return (
            deal && (
              <DealCard
                key={deal.id}
                deal={deal}
                organization={nameOf(organizationById, deal.organization_id)}
                index={index}
                count={dealIds.length}
                top={start}
                measure={virtualizer.measureElement}
                onFocus={() => setFocusedId(deal.id)}
              />
            )
          )
        })}
      </ul>
    </div>
  )
}
