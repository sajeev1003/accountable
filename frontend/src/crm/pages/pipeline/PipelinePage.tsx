import { useMemo, useState } from 'react'
import {
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DropAnimation,
  type Over,
} from '@dnd-kit/core'
import { PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/EmptyState'
import { Figure, Figures } from '@/components/Figures'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { DealForm } from '@/crm/components/DealForm'
import { applyMove, columnFigures, moveCard, placeOf, toColumns, type Columns, type Move } from '@/crm/logic/board'
import { movedMessage } from '@/crm/logic/messages'
import { expectedRevenue, openDeals, total } from '@/crm/logic/metrics'
import { nameOf } from '@/crm/logic/records'
import { STAGES, stageName } from '@/crm/logic/stages'
import { Column } from '@/crm/pages/pipeline/Column'
import { CardFace, cardClasses } from '@/crm/pages/pipeline/DealCard'
import { keyboardCodes, nextPlace, placeUnderCard } from '@/crm/pages/pipeline/keyboard'
import { useCrm, useMoveDeal } from '@/crm/queries'
import type { Stage } from '@/crm/types'
import { useToday } from '@/lib/dates'
import { money, number } from '@/lib/format'
import { cn } from '@/lib/utils'

const isColumn = (id: number | string) => typeof id === 'string'

/** The column under the pointer, then the nearest card in it. */
const findPlace: CollisionDetection = (args) => {
  const { droppableContainers, droppableRects, pointerCoordinates } = args
  if (!pointerCoordinates) return placeUnderCard(args)
  const { x } = pointerCoordinates
  const distance = (id: number | string) => {
    const { left, right } = droppableRects.get(id)!
    return Math.max(left - x, x - right, 0)
  }
  const columns = droppableContainers.filter(({ id }) => isColumn(id) && droppableRects.has(id))
  const column = columns.reduce((best, other) => (distance(other.id) < distance(best.id) ? other : best))
  const ids = new Set<number | string>(column.data.current!.dealIds as number[])
  const cards = droppableContainers.filter(({ id }) => ids.has(id))
  return closestCenter({ ...args, droppableContainers: cards.length > 0 ? cards : [column] })
}

/** A dropped card glides into its place. Until it lands, clicks go through it, to the cards underneath. */
const landing: DropAnimation = {
  duration: 180,
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: '0' }, dragOverlay: { ['pointer-events' as 'pointerEvents']: 'none' } },
  }),
}

/** The stage and place of whatever the held card is over. An empty column's place is 0. */
function placeOver(over: Over): { stage: Stage; index: number } {
  const card = over.data.current?.sortable as { containerId: Stage; index: number } | undefined
  return card ? { stage: card.containerId, index: card.index } : { stage: over.id as Stage, index: 0 }
}

export function PipelinePage() {
  const crm = useCrm()
  const today = useToday()
  const moveDeal = useMoveDeal()
  const [adding, setAdding] = useState<Stage>()
  /** The card being dragged, and the columns as they look while it's held. */
  const [held, setHeld] = useState<{ id: number; columns: Columns; byKeyboard: boolean }>()
  /** Moves that are shown but not saved yet. One that can't be saved is taken out, which puts its card back. */
  const [unsaved, setUnsaved] = useState<Move[]>([])

  const deals = useMemo(
    () => unsaved.reduce((moved, move) => applyMove(moved, move, today), crm.deals),
    [crm.deals, unsaved, today],
  )
  const dealById = useMemo(() => new Map(deals.map((deal) => [deal.id, deal])), [deals])
  const settled = useMemo(() => toColumns(deals), [deals])
  const figures = useMemo(() => columnFigures(deals), [deals])
  const open = useMemo(() => openDeals(deals), [deals])
  const columns = held?.columns ?? settled
  const heldDeal = held && dealById.get(held.id)

  const sensors = useSensors(
    // A few pixels of movement start a drag, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: nextPlace, keyboardCodes, scrollBehavior: 'auto' }),
  )

  function enterColumn({ active, over }: DragOverEvent) {
    if (!held || !over) return
    const target = placeOver(over)
    if (target.stage === placeOf(held.columns, held.id).stage) return
    // With the mouse, the lower half of a card means after it.
    const rect = active.rect.current.translated
    const after =
      !isColumn(over.id) &&
      !held.byKeyboard &&
      rect !== null &&
      rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2
    const index = target.index + (after ? 1 : 0)
    setHeld({ ...held, columns: moveCard(held.columns, { id: held.id, stage: target.stage, index }) })
  }

  function drop({ over }: DragEndEvent) {
    setHeld(undefined)
    if (!held || !dealById.has(held.id)) return
    const now = placeOf(held.columns, held.id)
    const place = over && placeOver(over).stage === now.stage && !isColumn(over.id) ? placeOver(over).index : now.index
    const before = placeOf(settled, held.id)
    const move: Move = { id: held.id, stage: now.stage, index: place }
    if (move.stage !== before.stage || move.index !== before.index) void save(move, move.stage !== before.stage)
  }

  async function save(move: Move, changedStage: boolean) {
    const { name } = dealById.get(move.id)!
    setUnsaved((moves) => [...moves, move])
    try {
      const saved = await moveDeal.mutateAsync(move)
      if (changedStage) toast.success(movedMessage(saved))
    } catch (error) {
      toast.error(`${name} wasn't moved. ${(error as Error).message}`)
    }
    setUnsaved((moves) => moves.filter((other) => other !== move))
  }

  const nameOfCard = (id: number | string) => dealById.get(Number(id))?.name ?? 'The card'
  const describe = (over: Over) => {
    const { stage, index } = placeOver(over)
    return `place ${index + 1} in ${stageName(stage)}`
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${nameOfCard(active.id)} picked up.`,
    onDragOver: ({ active, over }) => (over ? `${nameOfCard(active.id)} is at ${describe(over)}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${nameOfCard(active.id)} dropped at ${describe(over)}.` : undefined),
    onDragCancel: ({ active }) => `${nameOfCard(active.id)} put back.`,
  }

  return (
    <div className="-mx-2 -mb-10 flex h-[calc(100vh-24px)] flex-col">
      <PageHeader
        title="Pipeline"
        badge={
          <div className="ml-7">
            <Figures>
              <Figure label={`Open deals, ${number(open.length)} in all`}>{money(total(open).value)}</Figure>
              <Figure label="Expected revenue">{money(expectedRevenue(open))}</Figure>
            </Figures>
          </div>
        }
      >
        <Button onClick={() => setAdding('new')}>
          <PlusIcon />
          New deal
        </Button>
      </PageHeader>

      {deals.length === 0 ? (
        <div className="rounded-panel bg-panel">
          <EmptyState message="No deals yet. Add one to start your pipeline." />
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={findPlace}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable:
                'Press Space to pick up this deal, the arrow keys to move it, Space to drop it, and Escape to put it back.',
            },
          }}
          onDragStart={({ active, activatorEvent }) =>
            setHeld({
              id: Number(active.id),
              columns: settled,
              byKeyboard: activatorEvent instanceof KeyboardEvent,
            })
          }
          onDragOver={enterColumn}
          onDragEnd={drop}
          onDragCancel={() => setHeld(undefined)}
        >
          {/* The columns share their rows, so their cards start level however the figures wrap. */}
          <div className="grid min-h-0 flex-1 grid-cols-6 grid-rows-[auto_auto_minmax(0,1fr)] gap-x-2.5">
            {STAGES.map(({ key }) => (
              <Column
                key={key}
                stage={key}
                dealIds={columns[key]}
                heldId={held?.id}
                dealById={dealById}
                organizationById={crm.organizationById}
                figures={figures[key]}
                onAdd={() => setAdding(key)}
              />
            ))}
          </div>
          <DragOverlay dropAnimation={landing}>
            {heldDeal && (
              <div
                className={cn(
                  cardClasses,
                  'cursor-grabbing shadow-lifted',
                  held.byKeyboard && 'outline-2 outline-offset-2 outline-info',
                )}
              >
                <CardFace deal={heldDeal} organization={nameOf(crm.organizationById, heldDeal.organization_id)} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {adding && <DealForm stage={adding} onClose={() => setAdding(undefined)} />}
    </div>
  )
}
