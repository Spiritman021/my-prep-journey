import type { ClassMarks, DayDoc, Lesson } from '../types'
import { MAX_TASK_LENGTH, cleanText } from './plan'

/** A timetable task that was finished. */
export interface Completion {
  day: string
  taskId: string
}

/** The same for a class and for the timetable task it was planned as. */
export function lessonKey({ title, subject }: Lesson): string {
  return `${subject}/${cleanText(title, MAX_TASK_LENGTH).toLowerCase()}`
}

/** Every finished task, by lesson key, to compare classes with. */
export function completionsByLesson(
  days: Iterable<readonly [string, DayDoc]>,
): Map<string, Completion[]> {
  const found = new Map<string, Completion[]>()
  for (const [day, { plan, doneTaskIds }] of days) {
    for (const { id, text, subject } of plan) {
      if (!doneTaskIds.includes(id)) continue
      const key = lessonKey({ title: text, subject })
      found.set(key, [...(found.get(key) ?? []), { day, taskId: id }])
    }
  }
  return found
}

/** A class is done when it was ticked in the list, or by a finished task that still counts. */
export function isClassDone(
  title: string,
  completions: readonly Completion[],
  marks: ClassMarks | undefined,
): boolean {
  return (
    marks?.done.includes(title) === true ||
    completions.some(({ taskId }) => !marks?.ignoredTaskIds.includes(taskId))
  )
}
