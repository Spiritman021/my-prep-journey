import { useDraggable } from '@dnd-kit/core'
import { useState, type FormEvent } from 'react'
import { addGoal, deleteGoal, updateGoal } from '../data/goals'
import type { Subscription } from '../hooks/useSubscription'
import { formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import {
  MAX_GOALS,
  MAX_GOAL_LENGTH,
  dueLabel,
  goalError,
  goalProgress,
  type GoalDetails,
} from '../lib/goals'
import { cleanText } from '../lib/plan'
import { SUBJECTS, type Goal } from '../types'
import { DragHandle, rowListeners, type DragItem } from './dragAndDrop'
import { useNotify } from './Notifications'
import { Button, Card, ErrorNotice, Field, IconButton, Loading, SelectField, Tick } from './ui'

interface MiniGoalsProps {
  uid: string
  today: string
  goals: Subscription<Goal[]>
  /** Opens the timetable form with this goal filled in. */
  onPlan: (goal: Goal) => void
}

export function MiniGoals({ uid, today, goals, onPlan }: MiniGoalsProps) {
  const { watchSave } = useNotify()
  const [adding, setAdding] = useState(false)
  const list = goals.data ?? []
  const doneCount = list.filter((g) => g.done).length

  return (
    <Card
      title="Mini goals"
      action={list.length > 0 && <p className="text-muted">{`${doneCount} of ${list.length} done`}</p>}
    >
      {goals.loading ? (
        <Loading label="Loading your mini goals" />
      ) : goals.error ? (
        <ErrorNotice message={dataErrorMessage(goals.error)} onRetry={goals.retry} />
      ) : (
        <>
          {list.length === 0 && (
            <p className="text-muted">
              Break your exam preparation into smaller targets, each with its own date.
            </p>
          )}
          {list.some((g) => !g.done) && (
            <p className="text-muted">Drag a goal onto a day in your timetable, or press Plan.</p>
          )}
          <ul className="grid gap-x-8 lg:grid-cols-2">
            {list.map((goal) => (
              <GoalRow
                key={goal.id}
                goal={goal}
                today={today}
                onToggle={() => watchSave(updateGoal(uid, goal.id, { done: !goal.done }))}
                onSave={(details) => watchSave(updateGoal(uid, goal.id, details))}
                onDelete={() => watchSave(deleteGoal(uid, goal.id))}
                onPlan={() => onPlan(goal)}
              />
            ))}
          </ul>
          {adding && list.length < MAX_GOALS ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <GoalForm
                initial={{ text: '', subject: '', date: '' }}
                today={today}
                submitLabel="Add goal"
                onCancel={() => setAdding(false)}
                onSubmit={(details) => {
                  watchSave(addGoal(uid, details))
                  setAdding(false)
                }}
              />
            </div>
          ) : list.length < MAX_GOALS ? (
            <Button className="mt-4 w-full" onClick={() => setAdding(true)}>
              Add a mini goal
            </Button>
          ) : (
            <p className="mt-4 text-muted">
              You have {MAX_GOALS} mini goals. Delete one to add another.
            </p>
          )}
        </>
      )}
    </Card>
  )
}

interface GoalRowProps {
  goal: Goal
  today: string
  onToggle: () => void
  onSave: (details: GoalDetails) => void
  onDelete: () => void
  onPlan: () => void
}

function GoalRow({ goal, today, onToggle, onSave, onDelete, onPlan }: GoalRowProps) {
  const [editing, setEditing] = useState(false)
  const item: DragItem = { kind: 'goal', label: goal.text, goal }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `goal/${goal.id}`,
    data: item,
    disabled: goal.done || editing,
  })

  if (editing) {
    return (
      <li className="border-b border-line py-4">
        <GoalForm
          initial={goal}
          today={today}
          submitLabel="Save"
          onCancel={() => setEditing(false)}
          onSubmit={(details) => {
            onSave(details)
            setEditing(false)
          }}
        />
      </li>
    )
  }

  const overdue = !goal.done && goal.date < today
  const { total, done, percent } = goalProgress(goal)
  return (
    <li
      ref={setNodeRef}
      {...(goal.done ? {} : rowListeners(listeners))}
      className={`border-b border-line py-3 ${goal.done ? '' : 'cursor-grab'} ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center gap-1">
        {!goal.done && <DragHandle label={goal.text} attributes={attributes} listeners={listeners} />}
        <Tick checked={goal.done} label={goal.text} onChange={onToggle} />
        <div className="min-w-0 flex-1 px-1">
          <p className={`font-medium break-words ${goal.done ? 'text-muted line-through' : ''}`}>
            {goal.text}
          </p>
          <p className="text-sm text-muted">
            {goal.subject && `${goal.subject} · `}
            {!goal.done && (
              <>
                <span className={`font-medium ${overdue ? 'text-danger' : 'text-accent'}`}>
                  {dueLabel(goal.date, today)}
                </span>
                {' · '}
              </>
            )}
            {formatDateKey(goal.date, { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
      </div>
      <div className="mt-1 flex items-center gap-1 pl-2">
        <div className="mr-2 min-w-0 flex-1">
          <p className="text-sm text-muted">
            {total === 0 ? 'No tasks planned yet' : `${done} of ${total} ${total === 1 ? 'task' : 'tasks'} · ${percent}%`}
          </p>
          <div
            role="progressbar"
            aria-label={`Progress of ${goal.text}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-1 h-2 overflow-hidden rounded-full bg-well"
          >
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        </div>
        {!goal.done && (
          <Button variant="quiet" aria-label={`Plan a task for: ${goal.text}`} onClick={onPlan}>
            Plan
          </Button>
        )}
        <IconButton icon="edit" label={`Edit mini goal: ${goal.text}`} onClick={() => setEditing(true)} />
        <IconButton icon="delete" label={`Delete mini goal: ${goal.text}`} onClick={onDelete} />
      </div>
    </li>
  )
}

interface GoalFormProps {
  initial: GoalDetails
  today: string
  submitLabel: string
  onSubmit: (details: GoalDetails) => void
  onCancel: () => void
}

function GoalForm({ initial, today, submitLabel, onSubmit, onCancel }: GoalFormProps) {
  const [text, setText] = useState(initial.text)
  const [subject, setSubject] = useState(initial.subject)
  const [date, setDate] = useState(initial.date)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const details = { text: cleanText(text, MAX_GOAL_LENGTH), subject, date }
    const problem = goalError(details, today, initial.date)
    setError(problem)
    if (!problem) onSubmit(details)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      noValidate
      className="space-y-3"
    >
      <Field
        autoFocus
        label="Mini goal"
        value={text}
        maxLength={MAX_GOAL_LENGTH}
        placeholder="For example, finish Quant basics"
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
      />
      <SelectField
        label="Subject (optional)"
        value={subject}
        options={[
          { value: '', label: 'No subject' },
          ...SUBJECTS.map((s) => ({ value: s, label: s })),
        ]}
        onChange={(e) => setSubject(e.target.value as Goal['subject'])}
      />
      <Field
        label="Target date"
        type="date"
        min={today}
        max="2099-12-31"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      {error && <ErrorNotice message={error} />}
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
