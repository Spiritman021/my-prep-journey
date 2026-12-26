import { daysBetween } from './dates'
import { MAX_FOCUS_MINUTES } from './timer'
import { SUBJECTS, type DayDoc, type PlanTask } from '../types'

export const MAX_PLAN_TASKS = 12
export const MAX_TASK_LENGTH = 200
/** Today and the days after it that can be planned. */
export const PLAN_DAYS = 28
/** The timetable shows this many days at a time. */
export const PAGE_DAYS = 14

/** Which page of days a day is on: 0 starts today, 1 comes after it and -1 before it. */
export function dayPage(today: string, day: string): number {
  return Math.floor(daysBetween(today, day) / PAGE_DAYS)
}

/** Trims, collapses spaces and limits the length of anything the user types. */
export function cleanText(text: string, maxLength: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength).trim()
}

/** Ids start with the time they were made, so they also keep tasks in the order added. */
export function newTaskId(now: number): string {
  return `${now.toString(36)}-${crypto.randomUUID().slice(0, 8)}`
}

/**
 * Tasks the user has arranged by hand come first, in that order. The rest follow: those
 * with a start time in time order, then the others in the order added.
 */
export function sortPlan(tasks: readonly PlanTask[], arranged: readonly string[] = []): PlanTask[] {
  const position = (id: string) => {
    const index = arranged.indexOf(id)
    return index === -1 ? arranged.length : index
  }
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  return [...tasks].sort(
    (a, b) =>
      position(a.id) - position(b.id) ||
      compare(a.time || '~', b.time || '~') ||
      compare(a.id, b.id),
  )
}

/** Returns what is wrong with a task, or null when it can be saved. */
export function planTaskError(task: Omit<PlanTask, 'id'>): string | null {
  if (!cleanText(task.text, MAX_TASK_LENGTH)) return 'Enter what you will study.'
  if (!SUBJECTS.includes(task.subject)) return 'Choose a subject.'
  if (!Number.isInteger(task.minutes) || task.minutes < 1 || task.minutes > MAX_FOCUS_MINUTES) {
    return `Set the timer to whole minutes, from 1 to ${MAX_FOCUS_MINUTES}.`
  }
  if (task.time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)) return 'Enter a valid start time.'
  return null
}

/** The task ids after dragging one task to the place of another. */
export function reorder(tasks: readonly PlanTask[], movedId: string, overId: string): string[] {
  const ids = tasks.map((t) => t.id)
  const from = ids.indexOf(movedId)
  const to = ids.indexOf(overId)
  if (from === -1 || to === -1) return ids
  ids.splice(to, 0, ...ids.splice(from, 1))
  return ids
}

export interface DayProgress {
  total: number
  done: number
  percent: number
  /** Tasks that must be done for the day to count: 60% of the plan, rounded up. */
  needed: number
  /** True when the day counts towards the streak. A day without a plan never does. */
  counts: boolean
}

export function dayProgress(day: DayDoc | undefined): DayProgress {
  const total = day?.plan.length ?? 0
  const done = day?.plan.filter((t) => day.doneTaskIds.includes(t.id)).length ?? 0
  const needed = Math.ceil((total * 3) / 5)
  return {
    total,
    done,
    percent: total === 0 ? 0 : Math.floor((done / total) * 100),
    needed,
    counts: total > 0 && done >= needed,
  }
}

/** A task carried over keeps its id, so it can be done on one day and not on another. */
export function isDoneOnAnotherDay(
  days: ReadonlyMap<string, DayDoc>,
  day: string,
  taskId: string,
): boolean {
  return [...days].some(([key, { doneTaskIds }]) => key !== day && doneTaskIds.includes(taskId))
}

const sameTask = (a: PlanTask, b: PlanTask) =>
  a.id === b.id ||
  (a.subject === b.subject && cleanText(a.text, 200).toLowerCase() === cleanText(b.text, 200).toLowerCase())

/** Yesterday's unfinished tasks that are not already in today's timetable. */
export function carryOverCandidates(
  yesterday: DayDoc | undefined,
  today: readonly PlanTask[],
): PlanTask[] {
  const candidates: PlanTask[] = []
  for (const task of yesterday?.plan ?? []) {
    if (yesterday?.doneTaskIds.includes(task.id)) continue
    if (![...today, ...candidates].some((t) => sameTask(t, task))) candidates.push(task)
  }
  return candidates
}

/**
 * The tasks to copy into today: never more than fit. They keep their ids, so repeating
 * the action, even from another device, cannot create a duplicate.
 */
export function tasksToCarry(
  yesterday: DayDoc | undefined,
  today: readonly PlanTask[],
  onlyId?: string,
): PlanTask[] {
  return carryOverCandidates(yesterday, today)
    .filter((t) => !onlyId || t.id === onlyId)
    .slice(0, Math.max(0, MAX_PLAN_TASKS - today.length))
}
