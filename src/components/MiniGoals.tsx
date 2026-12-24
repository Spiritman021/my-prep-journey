import { useCallback, useState, type FormEvent } from 'react'
import { addGoal, deleteGoal, updateGoal, watchGoals } from '../data/goals'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import { formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { MAX_GOALS, MAX_GOAL_LENGTH, dueLabel, goalError, type GoalDetails } from '../lib/goals'
import { cleanText } from '../lib/plan'
import type { Goal } from '../types'
import { useNotify } from './Notifications'
import { Button, Card, ErrorNotice, Field, IconButton, Loading, Tick } from './ui'

export function MiniGoals({ uid, today }: { uid: string; today: string }) {
  const { watchSave } = useNotify()
  const [adding, setAdding] = useState(false)
  const goals = useSubscription(
    useCallback<Subscribe<Goal[]>>((onData, onError) => watchGoals(uid, onData, onError), [uid]),
  )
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
          <ul className="grid gap-x-8 lg:grid-cols-2">
            {list.map((goal) => (
              <GoalRow
                key={goal.id}
                goal={goal}
                today={today}
                onToggle={() => watchSave(updateGoal(uid, goal.id, { done: !goal.done }))}
                onSave={(details) => watchSave(updateGoal(uid, goal.id, details))}
                onDelete={() => watchSave(deleteGoal(uid, goal.id))}
              />
            ))}
          </ul>
          {adding && list.length < MAX_GOALS ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <GoalForm
                initial={{ text: '', date: '' }}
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
}

function GoalRow({ goal, today, onToggle, onSave, onDelete }: GoalRowProps) {
  const [editing, setEditing] = useState(false)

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
  return (
    <li className="flex items-center gap-1 border-b border-line py-2">
      <Tick checked={goal.done} label={goal.text} onChange={onToggle} />
      <div className="min-w-0 flex-1 px-1">
        <p className={`font-medium break-words ${goal.done ? 'text-muted line-through' : ''}`}>
          {goal.text}
        </p>
        <p className="text-sm text-muted">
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
      <IconButton icon="edit" label={`Edit mini goal: ${goal.text}`} onClick={() => setEditing(true)} />
      <IconButton icon="delete" label={`Delete mini goal: ${goal.text}`} onClick={onDelete} />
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
  const [date, setDate] = useState(initial.date)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const details = { text: cleanText(text, MAX_GOAL_LENGTH), date }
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
