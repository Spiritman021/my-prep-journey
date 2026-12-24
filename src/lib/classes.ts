import type { DayDoc, Lesson } from '../types'
import { MAX_TASK_LENGTH, cleanText } from './plan'

/** The same for a class and for the timetable task it was planned as. */
export function lessonKey({ title, subject }: Lesson): string {
  return `${subject}/${cleanText(title, MAX_TASK_LENGTH).toLowerCase()}`
}

/** Keys of everything done on these days, to compare classes with. */
export function doneLessonKeys(days: Iterable<DayDoc>): Set<string> {
  const keys = new Set<string>()
  for (const { plan, doneTaskIds } of days) {
    for (const { id, text, subject } of plan) {
      if (doneTaskIds.includes(id)) keys.add(lessonKey({ title: text, subject }))
    }
  }
  return keys
}
