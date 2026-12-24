import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type CollisionDetection,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
  type Over,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useState, type ReactNode } from 'react'
import type { Goal, Lesson, PlanTask } from '../types'
import { Icon } from './ui'

/** What is being dragged. */
export type DragItem =
  | { kind: 'goal'; label: string; goal: Goal }
  | { kind: 'class'; label: string; lesson: Lesson }
  | { kind: 'task'; label: string; task: PlanTask; day: string }

/** Where it can be dropped: a day in the picker, a task, or the list of the open day. */
export type DropTarget =
  | { kind: 'day'; label: string; day: string }
  | { kind: 'task'; label: string; task: PlanTask; day: string }
  | { kind: 'list'; label: string; day: string }

const itemOf = (active: Active) => active.data.current as unknown as DragItem
const targetOf = (over: Over | null) => (over?.data.current ?? null) as unknown as DropTarget | null

/** The day or task under the pointer wins over the list that surrounds it. */
const findTarget: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) return closestCenter(args)
  const hits = pointerWithin(args)
  const exact = hits.filter(
    ({ id }) =>
      args.droppableContainers.find((c) => c.id === id)?.data.current?.kind !== 'list',
  )
  return exact.length > 0 ? exact : hits
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${itemOf(active).label}.`,
  onDragOver: ({ over }) => (over ? `Over ${targetOf(over)?.label}.` : 'Not over a place to drop.'),
  onDragEnd: ({ active, over }) =>
    over
      ? `Dropped ${itemOf(active).label} on ${targetOf(over)?.label}.`
      : `Dropped ${itemOf(active).label}. Nothing changed.`,
  onDragCancel: ({ active }) => `Cancelled. ${itemOf(active).label} was not moved.`,
}

interface DragAndDropProps {
  onDrop: (item: DragItem, target: DropTarget) => void
  children: ReactNode
}

export function DragAndDrop({ onDrop, children }: DragAndDropProps) {
  const [dragged, setDragged] = useState<DragItem | null>(null)
  const sensors = useSensors(
    // A small movement is needed first, so ordinary clicks still work.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findTarget}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'Press space to pick up, the arrow keys to move, space again to drop, or escape to cancel.',
        },
      }}
      onDragStart={({ active }) => setDragged(itemOf(active))}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ active, over }) => {
        setDragged(null)
        const target = targetOf(over)
        if (target) onDrop(itemOf(active), target)
      }}
    >
      {children}
      {/* No drop animation: it slides back to the start, as if the move had failed. */}
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="flex cursor-grabbing items-center gap-2 rounded-xl border border-accent bg-card p-3 font-medium shadow-lg">
            <Icon name="grip" />
            <span className="min-w-0 truncate">{dragged.label}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

/**
 * With a mouse the whole row can be dragged. On a touch screen that would block scrolling,
 * so touch and keyboard use the handle.
 */
export function rowListeners(listeners: DraggableSyntheticListeners) {
  return { onMouseDown: listeners?.onMouseDown as React.MouseEventHandler | undefined }
}

interface DragHandleProps {
  label: string
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
}

export function DragHandle({ label, attributes, listeners }: DragHandleProps) {
  return (
    <button
      type="button"
      {...attributes}
      aria-label={`Drag: ${label}`}
      onTouchStart={listeners?.onTouchStart as React.TouchEventHandler | undefined}
      onKeyDown={listeners?.onKeyDown as React.KeyboardEventHandler | undefined}
      className="-ml-2 inline-flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-muted hover:text-ink"
    >
      <Icon name="grip" />
    </button>
  )
}
