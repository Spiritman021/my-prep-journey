import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type FormEvent, type ReactNode } from 'react'
import type { Days } from '../data/days'
import { deleteItem, saveItem } from '../data/items'
import { addPlanTasks, changePlanTask, deletePlanTask, setTaskDone } from '../data/plan'
import type { FocusTimerControls } from '../hooks/useFocusTimer'
import type { Subscription } from '../hooks/useSubscription'
import { addDays, formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { MAX_TASKS_PER_GOAL, goalOfTask, goalProgress } from '../lib/goals'
import {
  MAX_PLAN_TASKS,
  MAX_TASK_LENGTH,
  PAGE_DAYS,
  PLAN_DAYS,
  carryOverCandidates,
  cleanText,
  dayPage,
  dayProgress,
  isDoneOnAnotherDay,
  newTaskId,
  planTaskError,
  tasksToCarry,
} from '../lib/plan'
import { upcomingCopies } from '../lib/repeats'
import { isRevision, planRevisions, revisionDays } from '../lib/revision'
import { dismissCarryOver, isCarryOverDismissed } from '../lib/storage'
import { MAX_FOCUS_MINUTES, formatClock, formatMinutes } from '../lib/timer'
import { SUBJECTS, type DayDoc, type Goal, type Lesson, type PlanTask, type RepeatingTask, type Subject } from '../types'
import { DragHandle, rowListeners, type DragItem, type DropTarget } from './dragAndDrop'
import { useNotify } from './Notifications'
import {
  Button,
  Card,
  DeleteButton,
  ErrorNotice,
  Field,
  Icon,
  IconButton,
  Loading,
  SelectField,
  Tick,
} from './ui'

interface TimetableProps {
  uid: string
  today: string
  /** The day the account was made. No day before it can be opened. */
  joined: string
  days: Subscription<Days>
  goals: Goal[]
  repeats: RepeatingTask[]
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
  /** The class being planned. */
  lesson: Lesson | null
}

export function Timetable({
  uid,
  today,
  joined,
  days,
  goals,
  repeats,
  timer,
  date,
  onSelectDate,
  draft,
  onDraftChange,
}: TimetableProps) {
  const { watchSave, showError } = useNotify()

  const day = days.data?.get(date)
  const plan = day?.plan ?? []
  const isPast = date < today
  const yesterday = days.data?.get(addDays(today, -1))
  const openForm = () => onDraftChange({ key: (draft?.key ?? 0) + 1, goal: null, lesson: null })
  const stopRepeating = (repeat: RepeatingTask) => {
    watchSave(deleteItem(uid, 'repeats', repeat.id))
    for (const { day, taskId } of upcomingCopies(repeat.id, days.data ?? new Map(), today)) {
      const goalId = goalOfTask(goals, taskId)?.id ?? null
      watchSave(deletePlanTask(uid, taskId, { day, goalId }))
    }
  }
  const addRevisions = (task: PlanTask) => {
    const { add, full } = planRevisions(task, date, days.data ?? new Map())
    for (const revision of add) watchSave(addPlanTasks(uid, revision.day, [revision.task]))
    if (full.length > 0) {
      showError(`No revision was added on ${full.map(shortDate).join(' or ')}, because that day is full.`)
    }
  }
  const markDone = (taskId: string, done: boolean) => {
    // The mini goal still counts a task that stays done on another day.
    const keepGoal = !done && isDoneOnAnotherDay(days.data ?? new Map(), date, taskId)
    const goalId = keepGoal ? null : (goalOfTask(goals, taskId)?.id ?? null)
    watchSave(setTaskDone(uid, taskId, { day: date, goalId }, done))
  }
  const isFull = (day: string) => (days.data?.get(day)?.plan.length ?? 0) >= MAX_PLAN_TASKS

  return (
    <Card title="Timetable">
      {days.loading ? (
        <Loading label="Loading your timetable" />
      ) : days.error ? (
        <ErrorNotice message={dataErrorMessage(days.error)} onRetry={days.retry} />
      ) : (
        <>
          <DayPicker today={today} joined={joined} selected={date} days={days.data} onSelect={onSelectDate} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3">
            <h3 className="font-semibold">
              {date === today ? 'Today, ' : ''}
              {formatDateKey(date, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h3>
            {isPast && (
              <Button variant="quiet" onClick={() => onSelectDate(today)}>
                Back to today
              </Button>
            )}
          </div>
          {date <= today && plan.length > 0 && <Progress day={day} isPast={isPast} />}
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
          <TaskList day={date} tasks={plan} isPast={isPast}>
            {plan.length === 0 && (
              <p className="text-muted">
                {isPast
                  ? 'Nothing was planned on this day.'
                  : 'Nothing planned yet. Add tasks and set a timer for each one, or drag a mini goal or class here.'}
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
                  revisions={revisionDays(task.id, days.data ?? new Map())}
                  onRevise={() => addRevisions(task)}
                  onDone={(done) => markDone(task.id, done)}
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
          {isPast ? null : plan.length >= MAX_PLAN_TASKS ? (
            <p className="mt-4 text-muted">This day is full: {MAX_PLAN_TASKS} tasks.</p>
          ) : draft ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <PlanTaskForm
                key={`${date}/${draft.key}`}
                initial={{
                  ...BLANK,
                  text: draft.lesson?.title ?? draft.goal?.text ?? '',
                  subject: draft.lesson?.subject ?? (draft.goal?.subject || BLANK.subject),
                  minutes: draft.lesson ? CLASS_MINUTES : BLANK.minutes,
                }}
                initialGoalId={draft.goal?.id ?? null}
                goals={goals}
                canRepeat={repeats.length < MAX_PLAN_TASKS}
                submitLabel="Add task"
                cancelLabel="Close"
                onCancel={() => onDraftChange(null)}
                onSubmit={(task, { goalId, repeat }) => {
                  const id = newTaskId(Date.now())
                  if (repeat) {
                    // Saving this is enough: useRepeats then adds it to every day.
                    watchSave(saveItem(uid, 'repeats', { ...task, id, filledTo: addDays(date, -1) }))
                  } else {
                    watchSave(addPlanTasks(uid, date, [{ ...task, id }], goalId))
                  }
                  // A form opened for a goal or class closes; otherwise it is ready for the next task.
                  if (draft.goal || draft.lesson) onDraftChange(null)
                  else openForm()
                }}
              />
            </div>
          ) : (
            <Button className="mt-4 w-full" onClick={openForm}>
              Add a task
            </Button>
          )}
          {repeats.length > 0 && <Repeats repeats={repeats} onStop={stopRepeating} />}
        </>
      )}
    </Card>
  )
}

interface RepeatsProps {
  repeats: RepeatingTask[]
  onStop: (repeat: RepeatingTask) => void
}

function Repeats({ repeats, onStop }: RepeatsProps) {
  return (
    <div className="mt-6 border-t border-line pt-4">
      <h3 className="font-semibold">Repeats every day</h3>
      <ul className="mt-1">
        {repeats.map((repeat) => (
          <li key={repeat.id} className="flex items-center justify-between gap-2">
            <p className="min-w-0 break-words">
              {repeat.text}{' '}
              <span className="text-sm text-muted">
                {repeat.subject} · {formatMinutes(repeat.minutes)}
              </span>
            </p>
            <DeleteButton
              label={`Stop repeating: ${repeat.text}`}
              confirm="Stop?"
              onDelete={() => onStop(repeat)}
            />
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm text-muted">Stopping one also removes it from the days after today.</p>
    </div>
  )
}

const shortDate = (day: string) => formatDateKey(day, { day: 'numeric', month: 'short' })

interface DayPickerProps {
  today: string
  joined: string
  selected: string
  days: Days | undefined
  onSelect: (day: string) => void
}

/** Two weeks at a time, seven days to a row, so each column is the same weekday. */
function DayPicker({ today, joined, selected, days, onSelect }: DayPickerProps) {
  // Opening a day turns to its page. The buttons turn pages until another day is opened.
  const [turned, setTurned] = useState({ from: selected, page: dayPage(today, selected) })
  const page = turned.from === selected ? turned.page : dayPage(today, selected)
  const turnTo = (to: number) => setTurned({ from: selected, page: to })
  return (
    <>
      <div role="group" aria-label="Choose a day" className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: PAGE_DAYS }, (_, i) => addDays(today, page * PAGE_DAYS + i)).map((day) => (
          <DayButton
            key={day}
            day={day}
            isToday={day === today}
            isPast={day < today}
            disabled={day < joined && day < today}
            isSelected={day === selected}
            count={days?.get(day)?.plan.length ?? 0}
            onSelect={() => onSelect(day)}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between">
        <Button
          variant="quiet"
          className="px-2"
          disabled={page <= dayPage(today, joined)}
          onClick={() => turnTo(page - 1)}
        >
          <Icon name="back" />
          Earlier days
        </Button>
        <Button
          variant="quiet"
          className="px-2"
          disabled={page >= dayPage(today, addDays(today, PLAN_DAYS - 1))}
          onClick={() => turnTo(page + 1)}
        >
          Later days
          <Icon name="back" className="size-5 rotate-180" />
        </Button>
      </div>
    </>
  )
}

interface DayButtonProps {
  day: string
  isToday: boolean
  /** Earlier days can be opened, but nothing can be dropped on them. */
  isPast: boolean
  disabled: boolean
  isSelected: boolean
  count: number
  onSelect: () => void
}

function DayButton({ day, isToday, isPast, disabled, isSelected, count, onSelect }: DayButtonProps) {
  const name = formatDateKey(day, { weekday: 'long', day: 'numeric', month: 'long' })
  const tasks = count === 0 ? 'nothing planned' : `${count} ${count === 1 ? 'task' : 'tasks'}`
  const target: DropTarget = { kind: 'day', label: name, day }
  const { setNodeRef, isOver } = useDroppable({ id: `day/${day}`, data: target, disabled: isPast })
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-pressed={isSelected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl transition disabled:opacity-40 ${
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
  isPast: boolean
  children: ReactNode
}

/** The open day's tasks: they can be reordered, and a mini goal or class can be dropped anywhere here. */
function TaskList({ day, tasks, isPast, children }: TaskListProps) {
  const target: DropTarget = { kind: 'list', label: 'the open day', day }
  const { setNodeRef, isOver, active } = useDroppable({ id: 'list', data: target, disabled: isPast })
  const kind = (active?.data.current as DragItem | undefined)?.kind
  const isNew = !isPast && (kind === 'goal' || kind === 'class')
  return (
    <div
      ref={setNodeRef}
      className={`-mx-2 mt-2 rounded-xl px-2 py-1 ${isNew ? 'outline-2 outline-dashed outline-accent' : ''} ${
        isNew && isOver ? 'bg-well' : ''
      }`}
    >
      <SortableContext items={tasks.map((t) => `task/${t.id}`)} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </div>
  )
}

function Progress({ day, isPast }: { day: DayDoc | undefined; isPast: boolean }) {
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
        aria-label={isPast ? 'Tasks done on this day' : 'Tasks done today'}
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
          ? `${isPast ? 'This day' : 'Today'} counts towards your streak.`
          : isPast
            ? `This day needs ${left} more ${left === 1 ? 'task' : 'tasks'} done to count towards your streak.`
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
  /** Days that already have a revision of this task. */
  revisions: string[]
  onRevise: () => void
  /** Marks the task done without its timer, or takes that back. */
  onDone: (done: boolean) => void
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
  revisions,
  onRevise,
  onDone,
  onSave,
  onDelete,
}: TaskRowProps) {
  const [editing, setEditing] = useState(false)
  const { state } = timer
  // An earlier day keeps its tasks. They can only be marked done or not done.
  const isPast = date < today
  const isTiming =
    state.status !== 'idle' && state.task?.id === task.id && state.task.date === date

  const item: DragItem & DropTarget = { kind: 'task', label: task.text, task, day: date }
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: `task/${task.id}`,
    data: item,
    disabled: editing || isPast,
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
      className={`flex ${isPast ? '' : 'cursor-grab'} flex-wrap items-center gap-x-2 gap-y-1 border-b border-line py-3 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-1">
        {!isPast && <DragHandle label={task.text} attributes={attributes} listeners={listeners} />}
        <div className="min-w-0">
          <p className={`font-medium break-words ${done ? 'text-muted line-through' : ''}`}>{task.text}</p>
          <p className="text-sm text-muted">
            {task.time && `${task.time} · `}
            {task.subject} · {formatMinutes(task.minutes)}
          </p>
          {goal && <p className="text-sm break-words text-accent">Goal: {goal.text}</p>}
          {done && revisions.length > 0 && (
            <p className="text-sm text-muted">Revise on {revisions.map(shortDate).join(', ')}</p>
          )}
        </div>
      </div>
      {done ? (
        <div className="flex items-center gap-2">
          {!isPast && revisions.length === 0 && !isRevision(task.id) && (
            <Button aria-label={`Add revisions after 1, 7 and 21 days: ${task.text}`} onClick={onRevise}>
              Add revisions
            </Button>
          )}
          <p className="flex min-h-11 items-center gap-1.5 font-medium text-accent">
            <Icon name="check" className="size-4" />
            Done
          </p>
          {date <= today && (
            <IconButton icon="undo" label={`Mark as not done: ${task.text}`} onClick={() => onDone(false)} />
          )}
        </div>
      ) : isTiming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-lg font-semibold tabular-nums">{formatClock(timer.remaining)}</span>
          {state.status === 'running' ? (
            <Button onClick={timer.pause}>Pause</Button>
          ) : (
            <Button variant="primary" onClick={timer.resume}>
              Resume
            </Button>
          )}
          {state.phase === 'focus' && (
            <Button
              aria-label={`Mark done: ${task.text}`}
              onClick={() => {
                if (!timer.finishTask()) onDone(true)
              }}
            >
              Mark done
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center">
          {!isPast && (
            <>
              <IconButton icon="edit" label={`Edit task: ${task.text}`} onClick={() => setEditing(true)} />
              <IconButton icon="delete" label={`Delete task: ${task.text}`} onClick={onDelete} />
            </>
          )}
          {date <= today && (
            <IconButton icon="check" label={`Mark done: ${task.text}`} onClick={() => onDone(true)} />
          )}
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

/** Suggested timer for a class. It can be changed before adding it. */
const CLASS_MINUTES = 60

const BLANK: TaskDetails = { text: '', subject: 'Quant', minutes: 25, time: '' }

interface PlanTaskFormProps {
  initial: TaskDetails
  initialGoalId: string | null
  goals: Goal[]
  /** Given when the task can also be moved to another day. */
  days?: { today: string; current: string; isFull: (day: string) => boolean }
  /** True when the task can be set to repeat. */
  canRepeat?: boolean
  submitLabel: string
  cancelLabel: string
  onSubmit: (
    task: TaskDetails,
    to: { goalId: string | null; day?: string; repeat: boolean },
  ) => void
  onCancel: () => void
}

function PlanTaskForm({
  initial,
  initialGoalId,
  goals,
  days,
  canRepeat = false,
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
  const [repeat, setRepeat] = useState(false)
  // A mini goal has an end, so its tasks do not repeat.
  const showRepeat = canRepeat && goalId === ''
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
    if (!problem) onSubmit(task, { goalId: goalId || null, day, repeat: repeat && showRepeat })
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
      {showRepeat && (
        <label className="flex cursor-pointer items-center gap-1">
          <Tick checked={repeat} label="Repeat every day" onChange={() => setRepeat(!repeat)} />
          Repeat every day
        </label>
      )}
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
