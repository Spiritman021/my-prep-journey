import type { DayDoc, PlanTask, RepeatingTask } from '../types'
import { addDays } from './dates'
import { MAX_PLAN_TASKS, PLAN_DAYS } from './plan'

type Days = ReadonlyMap<string, DayDoc>

export const lastPlanDay = (today: string) => addDays(today, PLAN_DAYS - 1)

/** One id per day, so adding the same day twice, even from two devices, changes nothing. */
const idOn = (repeatId: string, day: string) => `${repeatId}-${day.replaceAll('-', '')}`

const isFrom = (repeatId: string, taskId: string) =>
  taskId.startsWith(`${repeatId}-`) && /^\d{8}$/.test(taskId.slice(repeatId.length + 1))

/** What to add to each day so every repeating task reaches the last day. Full days are skipped. */
export function dueRepeats(
  repeats: readonly RepeatingTask[],
  days: Days,
  today: string,
): Map<string, PlanTask[]> {
  const due = new Map<string, PlanTask[]>()
  const last = lastPlanDay(today)
  for (const { filledTo, ...task } of repeats) {
    const next = addDays(filledTo, 1)
    for (let day = next > today ? next : today; day <= last; day = addDays(day, 1)) {
      const adding = due.get(day) ?? []
      if ((days.get(day)?.plan.length ?? 0) + adding.length >= MAX_PLAN_TASKS) continue
      due.set(day, [...adding, { ...task, id: idOn(task.id, day) }])
    }
  }
  return due
}

/** Copies on the days after today that are not done yet. */
export function upcomingCopies(repeatId: string, days: Days, today: string) {
  return [...days].flatMap(([day, { plan, doneTaskIds }]) =>
    day <= today
      ? []
      : plan
          .filter((t) => isFrom(repeatId, t.id) && !doneTaskIds.includes(t.id))
          .map((t) => ({ day, taskId: t.id })),
  )
}
