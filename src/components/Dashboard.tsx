import { useCallback, useRef, useState } from 'react'
import { watchGoals } from '../data/goals'
import { markClassDone, unmarkClass } from '../data/classMarks'
import { changePlanTask, savePlanOrder, setTaskDone } from '../data/plan'
import { useClassProgress } from '../hooks/useClassProgress'
import { useDays } from '../hooks/useDays'
import { useFocusTimer } from '../hooks/useFocusTimer'
import { useRepeats } from '../hooks/useRepeats'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import { useToday } from '../hooks/useToday'
import { type Completion } from '../lib/classes'
import { toDateKey } from '../lib/dates'
import { MAX_TASKS_PER_GOAL, goalOfTask, goalProgress } from '../lib/goals'
import { MAX_PLAN_TASKS, reorder } from '../lib/plan'
import type { Goal, Lesson, PlanTask, UserProfile } from '../types'
import { ClassList } from './ClassList'
import { DayStreak } from './DayStreak'
import { DragAndDrop, type DragItem, type DropTarget } from './dragAndDrop'
import { ExamCountdown } from './ExamCountdown'
import { FocusTimer } from './FocusTimer'
import { MiniGoals } from './MiniGoals'
import { Mistakes } from './Mistakes'
import { MockTests } from './MockTests'
import { useNotify } from './Notifications'
import { Practice } from './Practice'
import { Syllabus } from './Syllabus'
import { Tabs, type Tab } from './Tabs'
import { Timetable, type TaskDraft } from './Timetable'
import { WeeklyReport } from './WeeklyReport'

export function Dashboard({ uid, profile }: { uid: string; profile: UserProfile }) {
  const { showError, watchSave } = useNotify()
  const today = useToday()
  const joined = toDateKey(profile.createdAt.toMillis())
  const days = useDays(uid, today, joined)
  const classProgress = useClassProgress(uid, days)
  const onSaveFailed = useCallback(
    () => showError('Your focus session could not be saved.'),
    [showError],
  )
  const timer = useFocusTimer(uid, onSaveFailed)
  const [tab, setTab] = useState<Tab>('Today')

  const goals = useSubscription(
    useCallback<Subscribe<Goal[]>>((onData, onError) => watchGoals(uid, onData, onError), [uid]),
  )
  const repeats = useRepeats(uid, today, days.data, watchSave)
  const [selected, setSelected] = useState({ day: today, chosenOn: today })
  // A day left open past midnight gives way to the new day. One opened as an earlier day stays.
  const date = selected.day < today && selected.day >= selected.chosenOn ? today : selected.day
  const selectDay = (day: string) => setSelected({ day, chosenOn: today })
  // Earlier days can be marked but not planned.
  const planDate = date < today ? today : date
  const timetable = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)

  const planGoal = (goal: Goal, day: string) => {
    if ((days.data?.get(day)?.plan.length ?? 0) >= MAX_PLAN_TASKS) {
      return showError(`That day is full: ${MAX_PLAN_TASKS} tasks.`)
    }
    if (goalProgress(goal).total >= MAX_TASKS_PER_GOAL) {
      return showError(`This mini goal already has ${MAX_TASKS_PER_GOAL} tasks.`)
    }
    selectDay(day)
    setDraft({ key: Date.now(), goal, lesson: null })
  }

  const planLesson = (lesson: Lesson, day: string) => {
    if ((days.data?.get(day)?.plan.length ?? 0) >= MAX_PLAN_TASKS) {
      return showError(`That day is full: ${MAX_PLAN_TASKS} tasks.`)
    }
    selectDay(day)
    setDraft({ key: Date.now(), goal: null, lesson })
  }

  /** Today's task goes back to not done as well. Earlier days keep their timetable and streak. */
  const undoClass = (courseId: string, title: string, completions: readonly Completion[]) => {
    const earlier = completions.filter(({ day }) => day < today).map(({ taskId }) => taskId)
    watchSave(unmarkClass(uid, courseId, title, earlier))
    for (const { day, taskId } of completions) {
      if (day < today) continue
      const goalId = goalOfTask(goals.data ?? [], taskId)?.id ?? null
      watchSave(setTaskDone(uid, taskId, { day, goalId }, false))
    }
  }

  const moveTask = (task: PlanTask, from: string, to: string) => {
    const { state } = timer
    if (days.data?.get(from)?.doneTaskIds.includes(task.id)) {
      return showError('This task is done, so it stays on its day.')
    }
    if (state.status !== 'idle' && state.task?.id === task.id) {
      return showError('Finish or reset this task’s timer before moving it.')
    }
    if ((days.data?.get(to)?.plan.length ?? 0) >= MAX_PLAN_TASKS) {
      return showError(`That day is full: ${MAX_PLAN_TASKS} tasks.`)
    }
    const goalId = goalOfTask(goals.data ?? [], task.id)?.id ?? null
    watchSave(changePlanTask(uid, task, { day: from, goalId }, { day: to, goalId }))
  }

  const onDrop = (item: DragItem, target: DropTarget) => {
    if (item.kind === 'goal') return planGoal(item.goal, target.day)
    if (item.kind === 'class') return planLesson(item.lesson, target.day)
    if (target.day !== item.day) return moveTask(item.task, item.day, target.day)
    if (target.kind === 'task' && target.task.id !== item.task.id) {
      const plan = days.data?.get(item.day)?.plan ?? []
      watchSave(savePlanOrder(uid, item.day, reorder(plan, item.task.id, target.task.id)))
    }
  }

  const layout = 'mx-auto grid max-w-5xl gap-4 px-4 pb-10 lg:grid-cols-2 lg:items-start lg:gap-6'
  const tabs = <Tabs tab={tab} onChange={setTab} />

  if (tab !== 'Today') {
    return (
      <>
        {tabs}
        <main className={layout}>
          <h1 className="sr-only">{tab}</h1>
          {tab === 'Progress' ? (
            <>
              <WeeklyReport uid={uid} today={today} />
              <MockTests uid={uid} today={today} />
            </>
          ) : tab === 'Practice' ? (
            <Practice uid={uid} today={today} />
          ) : (
            <>
              <Mistakes uid={uid} today={today} />
              <Syllabus uid={uid} today={today} examDate={profile.examDate} />
            </>
          )}
        </main>
      </>
    )
  }

  return (
    <DragAndDrop onDrop={onDrop}>
      {tabs}
      <main className={`${layout} lg:grid-rows-[auto_auto_auto_1fr]`}>
        <ExamCountdown uid={uid} profile={profile} today={today} />
        <DayStreak
          uid={uid}
          today={today}
          joined={joined}
          savedBest={profile.bestStreak ?? 0}
          days={days}
          onOpenDay={(day) => {
            selectDay(day)
            timetable.current?.scrollIntoView()
          }}
        />
        <div className="min-w-0 lg:col-span-2">
          <MiniGoals uid={uid} today={today} goals={goals} onPlan={(goal) => planGoal(goal, planDate)} />
        </div>
        {/* Next to the timetable on a wide screen, and just above it on a phone. */}
        <div className="min-w-0 empty:hidden lg:col-start-2 lg:row-start-3">
          <ClassList
            progress={classProgress}
            onPlan={(lesson) => planLesson(lesson, planDate)}
            onDone={(courseId, title) => watchSave(markClassDone(uid, courseId, title))}
            onUndo={undoClass}
          />
        </div>
        <div ref={timetable} className="min-w-0 scroll-mt-4 lg:col-start-1 lg:row-span-2 lg:row-start-3">
          <Timetable
            uid={uid}
            today={today}
            joined={joined}
            days={days}
            goals={goals.data ?? []}
            repeats={repeats}
            timer={timer}
            date={date}
            onSelectDate={selectDay}
            draft={draft}
            onDraftChange={setDraft}
          />
        </div>
        <div className="min-w-0 lg:col-start-2">
          <FocusTimer uid={uid} today={today} goalMinutes={profile.dailyGoalMinutes} timer={timer} />
        </div>
      </main>
    </DragAndDrop>
  )
}
