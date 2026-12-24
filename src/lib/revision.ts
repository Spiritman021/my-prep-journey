import type { DayDoc, PlanTask } from '../types'
import { addDays } from './dates'
import { MAX_PLAN_TASKS, MAX_TASK_LENGTH, cleanText } from './plan'

/** Days after finishing a task when it is worth seeing again. */
export const REVISION_GAPS = [1, 7, 21] as const
const REVISION_MINUTES = 15

type Days = ReadonlyMap<string, DayDoc>

/** Ids come from the task itself, so adding its revisions twice changes nothing. */
const revisionId = (taskId: string, gap: number) => `${taskId}-r${gap}`

export const isRevision = (taskId: string) => /-r(1|7|21)$/.test(taskId)

/** The days that hold a revision of this task, wherever they were moved to. */
export function revisionDays(taskId: string, days: Days): string[] {
  const ids = REVISION_GAPS.map((gap) => revisionId(taskId, gap))
  return [...days].filter(([, day]) => day.plan.some((t) => ids.includes(t.id))).map(([key]) => key).sort()
}

export interface RevisionPlan {
  add: { day: string; task: PlanTask }[]
  /** Days with no room left. */
  full: string[]
}

export function planRevisions(task: PlanTask, date: string, days: Days): RevisionPlan {
  const result: RevisionPlan = { add: [], full: [] }
  for (const gap of REVISION_GAPS) {
    const day = addDays(date, gap)
    if ((days.get(day)?.plan.length ?? 0) >= MAX_PLAN_TASKS) {
      result.full.push(day)
      continue
    }
    result.add.push({
      day,
      task: {
        id: revisionId(task.id, gap),
        text: cleanText(`Revise: ${task.text}`, MAX_TASK_LENGTH),
        subject: task.subject,
        minutes: Math.min(REVISION_MINUTES, task.minutes),
        time: '',
      },
    })
  }
  return result
}
