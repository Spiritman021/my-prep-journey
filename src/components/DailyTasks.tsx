import { useState, type FormEvent } from 'react'
import { saveTasks, type Days } from '../data/days'
import type { Subscription } from '../hooks/useSubscription'
import { addDays } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { dismissCarryOver, isCarryOverDismissed } from '../lib/storage'
import {
  MAX_TASKS,
  MAX_TASK_LENGTH,
  addTask,
  carryOver,
  carryOverCandidates,
  deleteTask,
  editTask,
  toggleTask,
} from '../lib/tasks'
import type { Task } from '../types'
import { useNotify } from './Notifications'
import { Button, Card, ErrorNotice, IconButton, Loading, Tick, inputClass } from './ui'

interface DailyTasksProps {
  uid: string
  today: string
  days: Subscription<Days>
}

export function DailyTasks({ uid, today, days }: DailyTasksProps) {
  const { watchSave } = useNotify()
  const tasks = days.data?.get(today)?.tasks ?? []
  const yesterday = days.data?.get(addDays(today, -1))?.tasks ?? []
  const save = (next: Task[]) => watchSave(saveTasks(uid, today, next))
  const doneCount = tasks.filter((t) => t.done).length

  return (
    <Card
      title="Today's top 3"
      action={tasks.length > 0 && <p className="text-muted">{`${doneCount} of ${tasks.length} done`}</p>}
    >
      {days.loading ? (
        <Loading label="Loading tasks" />
      ) : days.error ? (
        <ErrorNotice message={dataErrorMessage(days.error)} onRetry={days.retry} />
      ) : (
        <>
          <CarryOver
            key={today}
            uid={uid}
            today={today}
            candidates={carryOverCandidates(yesterday, tasks)}
            freeSlots={MAX_TASKS - tasks.length}
            onCarry={(onlyId) => save(carryOver(yesterday, tasks, onlyId))}
          />
          {tasks.length === 0 && (
            <p className="mb-3 text-muted">
              No tasks yet. Pick up to three things that matter most today.
            </p>
          )}
          <ul>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onToggle={() => save(toggleTask(tasks, task.id))}
                onEdit={(text) => save(editTask(tasks, task.id, text))}
                onDelete={() => save(deleteTask(tasks, task.id))}
              />
            ))}
          </ul>
          {tasks.length < MAX_TASKS && (
            <AddTask onAdd={(text) => save(addTask(tasks, crypto.randomUUID(), text))} />
          )}
        </>
      )}
    </Card>
  )
}

interface CarryOverProps {
  uid: string
  today: string
  candidates: Task[]
  freeSlots: number
  onCarry: (onlyId?: string) => void
}

function CarryOver({ uid, today, candidates, freeSlots, onCarry }: CarryOverProps) {
  const [dismissed, setDismissed] = useState(() => isCarryOverDismissed(uid, today))
  if (dismissed || candidates.length === 0 || freeSlots <= 0) return null
  return (
    <div className="mb-4 rounded-xl bg-well p-4">
      <h3 className="font-medium">Unfinished from yesterday</h3>
      <ul className="mt-2 space-y-2">
        {candidates.map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 break-words">{task.text}</span>
            <Button aria-label={`Add to today: ${task.text}`} onClick={() => onCarry(task.id)}>
              Add
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {candidates.length > 1 && candidates.length <= freeSlots && (
          <Button variant="primary" onClick={() => onCarry()}>
            Add all {candidates.length}
          </Button>
        )}
        <Button
          variant="quiet"
          onClick={() => {
            dismissCarryOver(uid, today)
            setDismissed(true)
          }}
        >
          No thanks
        </Button>
      </div>
    </div>
  )
}

interface TaskRowProps {
  task: Task
  onToggle: () => void
  onEdit: (text: string) => void
  onDelete: () => void
}

function TaskRow({ task, onToggle, onEdit, onDelete }: TaskRowProps) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft !== null) {
    return (
      <li className="py-1.5">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (draft.trim()) onEdit(draft)
            setDraft(null)
          }}
          onKeyDown={(event) => event.key === 'Escape' && setDraft(null)}
        >
          <input
            autoFocus
            aria-label="Edit task"
            className={`${inputClass} flex-[1_1_12rem]`}
            value={draft}
            maxLength={MAX_TASK_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" variant="primary">
            Save
          </Button>
          <Button onClick={() => setDraft(null)}>Cancel</Button>
        </form>
      </li>
    )
  }

  return (
    <li className="flex items-center gap-1 border-b border-line py-1.5">
      <Tick checked={task.done} label={task.text} onChange={onToggle} />
      <span className={`min-w-0 flex-1 px-1 break-words ${task.done ? 'text-muted line-through' : ''}`}>
        {task.text}
      </span>
      <IconButton icon="edit" label={`Edit task: ${task.text}`} onClick={() => setDraft(task.text)} />
      <IconButton icon="delete" label={`Delete task: ${task.text}`} onClick={onDelete} />
    </li>
  )
}

function AddTask({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <input
        aria-label="New task"
        className={inputClass}
        value={text}
        maxLength={MAX_TASK_LENGTH}
        placeholder="Add a task"
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" variant="primary" disabled={!text.trim()}>
        Add
      </Button>
    </form>
  )
}
