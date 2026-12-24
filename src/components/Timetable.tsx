import { useState, type FormEvent } from 'react'
import { deletePlanTask, savePlanTasks, type Days } from '../data/days'
import type { FocusTimerControls } from '../hooks/useFocusTimer'
import type { Subscription } from '../hooks/useSubscription'
import { addDays, formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import {
  MAX_PLAN_TASKS,
  MAX_TASK_LENGTH,
  PLAN_DAYS,
  carryOverCandidates,
  cleanText,
  dayProgress,
  newTaskId,
  planTaskError,
  tasksToCarry,
} from '../lib/plan'
import { dismissCarryOver, isCarryOverDismissed } from '../lib/storage'
import { MAX_FOCUS_MINUTES, formatClock, formatMinutes } from '../lib/timer'
import { SUBJECTS, type DayDoc, type PlanTask, type Subject } from '../types'
import { useNotify } from './Notifications'
import { Button, Card, ErrorNotice, Field, Icon, IconButton, Loading, SelectField } from './ui'

interface TimetableProps {
  uid: string
  today: string
  days: Subscription<Days>
  timer: FocusTimerControls
}

export function Timetable({ uid, today, days, timer }: TimetableProps) {
  const { watchSave } = useNotify()
  const [selected, setSelected] = useState(today)
  // After midnight the selected day may be in the past, which can no longer be planned.
  const date = selected < today ? today : selected

  const day = days.data?.get(date)
  const plan = day?.plan ?? []
  const yesterday = days.data?.get(addDays(today, -1))
  const save = (tasks: PlanTask[]) => watchSave(savePlanTasks(uid, date, tasks))

  return (
    <Card title="Timetable">
      {days.loading ? (
        <Loading label="Loading your timetable" />
      ) : days.error ? (
        <ErrorNotice message={dataErrorMessage(days.error)} onRetry={days.retry} />
      ) : (
        <>
          <DayPicker today={today} selected={date} days={days.data} onSelect={setSelected} />
          <h3 className="mt-5 font-semibold">
            {date === today ? 'Today, ' : ''}
            {formatDateKey(date, { weekday: 'long', day: 'numeric', month: 'long' })}
          </h3>
          {date === today && plan.length > 0 && <Progress day={day} />}
          {date === today && (
            <CarryOver
              key={`carry-over/${today}`}
              uid={uid}
              today={today}
              candidates={carryOverCandidates(yesterday, plan)}
              freeSlots={MAX_PLAN_TASKS - plan.length}
              onCarry={(onlyId) => save(tasksToCarry(yesterday, plan, onlyId))}
            />
          )}
          {plan.length === 0 && (
            <p className="mt-2 text-muted">
              Nothing planned yet. Add tasks and set a timer for each one.
            </p>
          )}
          <ul className="mt-2">
            {plan.map((task) => (
              <TaskRow
                key={`${date}/${task.id}`}
                task={task}
                date={date}
                isToday={date === today}
                done={day?.doneTaskIds.includes(task.id) ?? false}
                timer={timer}
                onSave={(changed) => save([changed])}
                onDelete={() => watchSave(deletePlanTask(uid, date, task.id))}
              />
            ))}
          </ul>
          {plan.length < MAX_PLAN_TASKS ? (
            <AddTask key={`add/${date}`} onAdd={(task) => save([{ ...task, id: newTaskId(Date.now()) }])} />
          ) : (
            <p className="mt-4 text-muted">This day is full: {MAX_PLAN_TASKS} tasks.</p>
          )}
        </>
      )}
    </Card>
  )
}

interface DayPickerProps {
  today: string
  selected: string
  days: Days | undefined
  onSelect: (day: string) => void
}

/** Two weeks, seven days to a row, so each column is the same weekday. */
function DayPicker({ today, selected, days, onSelect }: DayPickerProps) {
  return (
    <div role="group" aria-label="Choose a day to plan" className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i)).map((day) => {
        const count = days?.get(day)?.plan.length ?? 0
        const name = formatDateKey(day, { weekday: 'long', day: 'numeric', month: 'long' })
        const tasks = count === 0 ? 'nothing planned' : `${count} ${count === 1 ? 'task' : 'tasks'}`
        return (
          <button
            key={day}
            type="button"
            aria-pressed={day === selected}
            onClick={() => onSelect(day)}
            className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl transition ${
              day === selected ? 'bg-accent text-on-accent' : 'bg-well text-ink hover:opacity-80'
            }`}
          >
            <span className="sr-only">{`${day === today ? 'Today, ' : ''}${name}, ${tasks}`}</span>
            <span aria-hidden="true" className="text-xs">
              {formatDateKey(day, { weekday: 'short' })}
            </span>
            <span aria-hidden="true" className="text-lg leading-tight font-semibold tabular-nums">
              {formatDateKey(day, { day: 'numeric' })}
            </span>
            <span className="flex h-2 items-center">
              {count > 0 && <span className="size-1.5 rounded-full bg-current" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Progress({ day }: { day: DayDoc | undefined }) {
  const { total, done, percent, needed, counts } = dayProgress(day)
  const left = needed - done
  return (
    <div className="mt-2">
      <p>
        <strong>
          {done} of {total} done
        </strong>{' '}
        <span className="text-muted">({percent}%)</span>
      </p>
      <div
        role="progressbar"
        aria-label="Tasks done today"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="relative mt-2 h-3 overflow-hidden rounded-full bg-well"
      >
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
        <div className="absolute inset-y-0 left-[60%] w-0.5 bg-ink" />
      </div>
      <p className={`mt-2 ${counts ? 'font-medium text-accent' : 'text-muted'}`}>
        {counts
          ? 'Today counts towards your streak.'
          : `Finish ${left} more ${left === 1 ? 'task' : 'tasks'} to reach 60% and count today.`}
      </p>
    </div>
  )
}

interface CarryOverProps {
  uid: string
  today: string
  candidates: PlanTask[]
  freeSlots: number
  onCarry: (onlyId?: string) => void
}

function CarryOver({ uid, today, candidates, freeSlots, onCarry }: CarryOverProps) {
  const [dismissed, setDismissed] = useState(() => isCarryOverDismissed(uid, today))
  if (dismissed || candidates.length === 0 || freeSlots <= 0) return null
  return (
    <div className="mt-4 rounded-xl bg-well p-4">
      <h4 className="font-medium">Unfinished from yesterday</h4>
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
  task: PlanTask
  date: string
  isToday: boolean
  done: boolean
  timer: FocusTimerControls
  onSave: (task: PlanTask) => void
  onDelete: () => void
}

function TaskRow({ task, date, isToday, done, timer, onSave, onDelete }: TaskRowProps) {
  const [editing, setEditing] = useState(false)
  const { state } = timer
  const isTiming =
    state.status !== 'idle' && state.task?.id === task.id && state.task.date === date

  if (editing && !isTiming && !done) {
    return (
      <li className="border-b border-line py-4">
        <PlanTaskForm
          initial={task}
          submitLabel="Save"
          cancelLabel="Cancel"
          onCancel={() => setEditing(false)}
          onSubmit={(changed) => {
            onSave({ ...changed, id: task.id })
            setEditing(false)
          }}
        />
      </li>
    )
  }

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line py-3">
      <div className="min-w-0 flex-[1_1_11rem]">
        <p className={`font-medium break-words ${done ? 'text-muted line-through' : ''}`}>{task.text}</p>
        <p className="text-sm text-muted">
          {task.time && `${task.time} · `}
          {task.subject} · {formatMinutes(task.minutes)}
        </p>
      </div>
      {done ? (
        <p className="flex min-h-11 items-center gap-1.5 font-medium text-accent">
          <Icon name="check" className="size-4" />
          Done
        </p>
      ) : isTiming ? (
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold tabular-nums">{formatClock(timer.remaining)}</span>
          {state.status === 'running' ? (
            <Button onClick={timer.pause}>Pause</Button>
          ) : (
            <Button variant="primary" onClick={timer.resume}>
              Resume
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center">
          <IconButton icon="edit" label={`Edit task: ${task.text}`} onClick={() => setEditing(true)} />
          <IconButton icon="delete" label={`Delete task: ${task.text}`} onClick={onDelete} />
          {isToday && (
            <Button
              variant="primary"
              className="ml-1"
              aria-label={`Start timer: ${task.text}`}
              disabled={state.status !== 'idle' && state.phase === 'focus'}
              onClick={() =>
                timer.start({
                  subject: task.subject,
                  focusMinutes: task.minutes,
                  breakMinutes: 0,
                  task: { id: task.id, text: task.text, date },
                })
              }
            >
              Start
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

type TaskDetails = Omit<PlanTask, 'id'>

const BLANK: TaskDetails = { text: '', subject: 'Quant', minutes: 25, time: '' }

function AddTask({ onAdd }: { onAdd: (task: TaskDetails) => void }) {
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState(0)
  if (!open) {
    return (
      <Button variant="secondary" className="mt-4 w-full" onClick={() => setOpen(true)}>
        Add a task
      </Button>
    )
  }
  return (
    <div className="mt-4 rounded-xl bg-well p-4">
      {/* A new key clears the form after each task, ready for the next one. */}
      <PlanTaskForm
        key={added}
        initial={BLANK}
        submitLabel="Add task"
        cancelLabel="Close"
        onCancel={() => setOpen(false)}
        onSubmit={(task) => {
          onAdd(task)
          setAdded(added + 1)
        }}
      />
    </div>
  )
}

interface PlanTaskFormProps {
  initial: TaskDetails
  submitLabel: string
  cancelLabel: string
  onSubmit: (task: TaskDetails) => void
  onCancel: () => void
}

function PlanTaskForm({ initial, submitLabel, cancelLabel, onSubmit, onCancel }: PlanTaskFormProps) {
  const [text, setText] = useState(initial.text)
  const [subject, setSubject] = useState<Subject>(initial.subject)
  const [minutes, setMinutes] = useState(String(initial.minutes))
  const [time, setTime] = useState(initial.time)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const task = {
      text: cleanText(text, MAX_TASK_LENGTH),
      subject,
      minutes: minutes.trim() === '' ? 0 : Number(minutes),
      time,
    }
    const problem = planTaskError(task)
    setError(problem)
    if (!problem) onSubmit(task)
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
        label="Task"
        value={text}
        maxLength={MAX_TASK_LENGTH}
        placeholder="For example, solve 3 DI sets"
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
      />
      <SelectField
        label="Subject"
        value={subject}
        options={SUBJECTS}
        onChange={(e) => setSubject(e.target.value as Subject)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Timer (min)"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_FOCUS_MINUTES}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
        <Field
          label="Start (optional)"
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </div>
      {error && <ErrorNotice message={error} />}
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>{cancelLabel}</Button>
      </div>
    </form>
  )
}
