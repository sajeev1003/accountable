/** Moving a card with the arrow keys, once Space has picked it up. */
import type {
  ClientRect,
  CollisionDetection,
  KeyboardCodes,
  KeyboardCoordinateGetter,
  UniqueIdentifier,
} from '@dnd-kit/core'
import { STAGES } from '@/crm/logic/stages'
import type { Stage } from '@/crm/types'

/** Enter opens a deal. While a card is held, Enter and Tab drop it like Space does, so the focus stays with it. */
export const keyboardCodes: KeyboardCodes = { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter', 'Tab'] }

/** What each column tells the board about itself. */
export type ColumnData = { stage: Stage; dealIds: number[] }

/** Where the held card goes next: the card above or below, or the one beside it in the next column. */
export const nextPlace: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, over, droppableContainers, droppableRects, collisionRect } = context
  if (!active || !collisionRect || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return
  event.preventDefault()

  const columns = STAGES.map(({ key }) => droppableContainers.get(key)?.data.current as ColumnData | undefined)
  const here = (over ?? active).id
  const column = columns.findIndex((data) => data?.stage === here || data?.dealIds.includes(here as number))
  const ids = columns[column]?.dealIds
  if (!ids) return

  if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
    const next = ids[ids.indexOf(here as number) + (event.code === 'ArrowUp' ? -1 : 1)]
    return corner(next === undefined ? undefined : droppableRects.get(next))
  }

  const beside = columns[column + (event.code === 'ArrowLeft' ? -1 : 1)]
  if (!beside) return
  const level = (id: UniqueIdentifier) => Math.abs((droppableRects.get(id)?.top ?? Infinity) - collisionRect.top)
  const [first, ...others] = beside.dealIds
  if (first === undefined) return corner(droppableRects.get(beside.stage))
  return corner(droppableRects.get(others.reduce((best, id) => (level(id) < level(best) ? id : best), first)))
}

/** What the held card is over: the arrow keys put its top left corner on that card's, or on an empty column's. */
export const placeUnderCard: CollisionDetection = ({ collisionRect, droppableContainers, droppableRects }) => {
  const places = droppableContainers.flatMap((container) => {
    const rect = droppableRects.get(container.id)
    const hasCards = (container.data.current as Partial<ColumnData>).dealIds?.length
    if (!rect || hasCards) return []
    return { id: container.id, distance: Math.hypot(rect.left - collisionRect.left, rect.top - collisionRect.top) }
  })
  return places.sort((a, b) => a.distance - b.distance).slice(0, 1)
}

function corner(rect: ClientRect | undefined) {
  return rect && { x: rect.left, y: rect.top }
}
