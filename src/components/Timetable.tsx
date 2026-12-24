import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type FormEvent, type ReactNode } from 'react'
import type { Days } from '../data/days'
import { addPlanTasks, changePlanTask, deletePlanTask } from '../data/plan'
import type { FocusTimerControls } from '../hooks/useFocusTimer'
import type { Subscription } from '../hooks/useSubscription'
import { addDays, formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { MAX_TASKS_PER_GOAL, goalOfTask, goalProgress } from '../lib/goals'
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
import { SUBJECTS, type DayDoc, type Goal, type PlanTask, type Subject } from '../types'
import { DragHandle, rowListeners, type DragItem, type DropTarget } from './dragAndDrop'
import { useNotify } from './Notifications'
import { Button, Card, ErrorNotice, Field, Icon, IconButton, Loading, SelectField } from './ui'

interface TimetableProps {
  uid: string
  today: string
  days: Subscription<Days>
  goals: Goal[]
  timer: FocusTimerControls
  /** The day being shown. */
  date: string
  onSelectDate: (day: string) => void
  /** The open "add a task" form, or null when it is closed. */
  draft: TaskDraft | null
  onDraftChange: (draft: TaskDraft | null) => void
}

export interface TaskDraft {
  /** Changes for every new form, so it starts fresh. */
  key: number
  goal: Goal | null
}

export function Timetable({
  uid,
  today,
  days,
  goals,
  timer,
  date,
  onSelectDate,
  draft,
  onDraftChange,
}: TimetableProps) {
  const { watchSave } = useNotify()

  const day = days.data?.get(date)
  const plan = day?.plan ?? []
  const yesterday = days.data?.get(addDays(today, -1))
  const openForm = (goal: Goal | null) => onDraftChange({ key: (draft?.key ?? 0) + 1, goal })
  const isFull = (day: string) => (days.data?.get(day)?.plan.length ?? 0) >= MAX_PLAN_TASKS

  return (
    <Card title="Timetable">
      {days.loading ? (
        <Loading label="Loading your timetable" />
      ) : days.error ? (
        <ErrorNotice message={dataErrorMessage(days.error)} onRetry={days.retry} />
      ) : (
        <>
          <DayPicker today={today} selected={date} days={days.data} onSelect={onSelectDate} />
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
              onCarry={(onlyId) =>
                watchSave(addPlanTasks(uid, date, tasksToCarry(yesterday, plan, onlyId)))
              }
            />
          )}
          <TaskList day={date} tasks={plan}>
            {plan.length === 0 && (
              <p className="text-muted">
                Nothing planned yet. Add tasks and set a timer for each one, or drag a mini goal here.
              </p>
            )}
            <ul>
              {plan.map((task) => (
                <TaskRow
                  key={`${date}/${task.id}`}
                  task={task}
                  date={date}
                  today={today}
                  done={day?.doneTaskIds.includes(task.id) ?? false}
                  goal={goalOfTask(goals, task.id)}
                  goals={goals}
                  isFull={isFull}
                  timer={timer}
                  onSave={(changed, to) =>
                    watchSave(
                      changePlanTask(
                        uid,
                        changed,
                        { day: date, goalId: goalOfTask(goals, task.id)?.id ?? null },
                        to,
                      ),
                    )
                  }
                  onDelete={() =>
                    watchSave(
                      deletePlanTask(uid, task.id, {
                        day: date,
                        goalId: goalOfTask(goals, task.id)?.id ?? null,
                      }),
                    )
                  }
                />
              ))}
            </ul>
          </TaskList>
          {plan.length >= MAX_PLAN_TASKS ? (
            <p className="mt-4 text-muted">This day is full: {MAX_PLAN_TASKS} tasks.</p>
          ) : draft ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <PlanTaskForm
                key={`${date}/${draft.key}`}
                initial={{
                  ...BLANK,
                  text: draft.goal?.text ?? '',
                  subject: draft.goal?.subject || BLANK.subject,
                }}
                initialGoalId={draft.goal?.id ?? null}
                goals={goals}
                submitLabel="Add task"
                cancelLabel="Close"
                onCancel={() => onDraftChange(null)}
                onSubmit={(task, { goalId }) => {
                  const id = newTaskId(Date.now())
                  watchSave(addPlanTasks(uid, date, [{ ...task, id }], goalId))
                  // A form opened for a goal closes; otherwise it is ready for the next task.
                  if (draft.goal) onDraftChange(null)
                  else openForm(null)
                }}
              />
            </div>
          ) : (
            <Button className="mt-4 w-full" onClick={() => openForm(null)}>
              Add a task
            </Button>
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
      {Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i)).map((day) => (
        <DayButton
          key={day}
          day={day}
          isToday={day === today}
          isSelected={day === selected}
          count={days?.get(day)?.plan.length ?? 0}
          onSelect={() => onSelect(day)}
        />
      ))}
    </div>
  )
}

interface DayButtonProps {
  day: string
  isToday: boolean
  isSelected: boolean
  count: number
  onSelect: () => void
}

function DayButton({ day, isToday, isSelected, count, onSelect }: DayButtonProps) {
  const name = formatDateKey(day, { weekday: 'long', day: 'numeric', month: 'long' })
  const tasks = count === 0 ? 'nothing planned' : `${count} ${count === 1 ? 'task' : 'tasks'}`
  const target: DropTarget = { kind: 'day', label: name, day }
  const { setNodeRef, isOver } = useDroppable({ id: `day/${day}`, data: target })
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl transition ${
        isSelected ? 'bg-accent text-on-accent' : 'bg-well text-ink hover:opacity-80'
      } ${isOver ? 'scale-105 ring-3 ring-accent ring-offset-2 ring-offset-card' : ''}`}
    >
      <span className="sr-only">{`${isToday ? 'Today, ' : ''}${name}, ${tasks}`}</span>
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
}

interface TaskListProps {
  day: string
  tasks: PlanTask[]
  children: ReactNode
}

/** The open day's tasks: they can be reordered, and a mini goal can be dropped anywhere here. */
function TaskList({ day, tasks, children }: TaskListProps) {
  const target: DropTarget = { kind: 'list', label: 'the open day', day }
  const { setNodeRef, isOver, active } = useDroppable({ id: 'list', data: target })
  const isGoal = (active?.data.current as DragItem | undefined)?.kind === 'goal'
  return (
    <div
      ref={setNodeRef}
      className={`-mx-2 mt-2 rounded-xl px-2 py-1 ${isGoal ? 'outline-2 outline-dashed outline-accent' : ''} ${
        isGoal && isOver ? 'bg-well' : ''
      }`}
    >
      <SortableContext items={tasks.map((t) => `task/${t.id}`)} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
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

interface TaskPlace {
  day: string
  goalId: string | null
}

interface TaskRowProps {
  task: PlanTask
  date: string
  today: string
  done: boolean
  goal: Goal | undefined
  goals: Goal[]
  isFull: (day: string) => boolean
  timer: FocusTimerControls
  onSave: (task: PlanTask, to: TaskPlace) => void
  onDelete: () => void
}

function TaskRow({
  task,
  date,
  today,
  done,
  goal,
  goals,
  isFull,
  timer,
  onSave,
  onDelete,
}: TaskRowProps) {
  const [editing, setEditing] = useState(false)
  const { state } = timer
  const isTiming =
    state.status !== 'idle' && state.task?.id === task.id && state.task.date === date

  const item: DragItem & DropTarget = { kind: 'task', label: task.text, task, day: date }
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: `task/${task.id}`,
    data: item,
    disabled: editing,
  })

  if (editing && !isTiming && !done) {
    return (
      <li ref={setNodeRef} className="border-b border-line py-4">
        <PlanTaskForm
          initial={task}
          initialGoalId={goal?.id ?? null}
          goals={goals}
          days={{ today, current: date, isFull }}
          submitLabel="Save"
          cancelLabel="Cancel"
          onCancel={() => setEditing(false)}
          onSubmit={(changed, to) => {
            onSave({ ...changed, id: task.id }, { day: to.day ?? date, goalId: to.goalId })
            setEditing(false)
          }}
        />
      </li>
    )
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...rowListeners(listeners)}
      className={`flex cursor-grab flex-wrap items-center gap-x-2 gap-y-1 border-b border-line py-3 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-1">
        <DragHandle label={task.text} attributes={attributes} listeners={listeners} />
        <div className="min-w-0">
          <p className={`font-medium break-words ${done ? 'text-muted line-through' : ''}`}>{task.text}</p>
          <p className="text-sm text-muted">
            {task.time && `${task.time} · `}
            {task.subject} · {formatMinutes(task.minutes)}
          </p>
          {goal && <p className="text-sm break-words text-accent">Goal: {goal.text}</p>}
        </div>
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
          {date === today && (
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
                  task: { id: task.id, text: task.text, date, goalId: goal?.id ?? null },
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

interface PlanTaskFormProps {
  initial: TaskDetails
  initialGoalId: string | null
  goals: Goal[]
  /** Given when the task can also be moved to another day. */
  days?: { today: string; current: string; isFull: (day: string) => boolean }
  submitLabel: string
  cancelLabel: string
  onSubmit: (task: TaskDetails, to: { goalId: string | null; day?: string }) => void
  onCancel: () => void
}

function PlanTaskForm({
  initial,
  initialGoalId,
  goals,
  days,
  submitLabel,
  cancelLabel,
  onSubmit,
  onCancel,
}: PlanTaskFormProps) {
  const [text, setText] = useState(initial.text)
  const [subject, setSubject] = useState<Subject>(initial.subject)
  const [minutes, setMinutes] = useState(String(initial.minutes))
  const [time, setTime] = useState(initial.time)
  const [goalId, setGoalId] = useState(initialGoalId ?? '')
  const [day, setDay] = useState(days?.current)
  const [error, setError] = useState<string | null>(null)

  const goalChoices = goals.filter(
    (g) => g.id === initialGoalId || (!g.done && goalProgress(g).total < MAX_TASKS_PER_GOAL),
  )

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
    if (!problem) onSubmit(task, { goalId: goalId || null, day })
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
        options={SUBJECTS.map((s) => ({ value: s, label: s }))}
        onChange={(e) => setSubject(e.target.value as Subject)}
      />
      {goalChoices.length > 0 && (
        <SelectField
          label="Mini goal (optional)"
          value={goalId}
          options={[
            { value: '', label: 'None' },
            ...goalChoices.map((g) => ({ value: g.id, label: g.text })),
          ]}
          onChange={(e) => setGoalId(e.target.value)}
        />
      )}
      {days && (
        <SelectField
          label="Day"
          value={day}
          options={Array.from({ length: PLAN_DAYS }, (_, i) => addDays(days.today, i))
            .filter((d) => d === days.current || !days.isFull(d))
            .map((d) => ({
              value: d,
              label: `${d === days.today ? 'Today, ' : ''}${formatDateKey(d, { weekday: 'short', day: 'numeric', month: 'short' })}`,
            }))}
          onChange={(e) => setDay(e.target.value)}
        />
      )}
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
