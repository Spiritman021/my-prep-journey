import type { DayDoc } from '../types'
import { addDays } from './dates'
import { dayProgress } from './plan'

/** Date keys that count towards the streak: at least 60% of the timetable was done. */
export type DoneDates = ReadonlySet<string>

/** Length of the unbroken run that ends on `end`, inclusive. */
function runEndingOn(done: DoneDates, end: string): number {
  let length = 0
  for (let day = end; done.has(day); day = addDays(day, -1)) length++
  return length
}

/**
 * Current streak. If today has not reached 60% yet, the streak is still the run up to
 * yesterday: a missed day only counts once that day is over.
 */
export function currentStreak(done: DoneDates, today: string): number {
  return runEndingOn(done, done.has(today) ? today : addDays(today, -1))
}

export function longestStreak(done: DoneDates): number {
  let best = 0
  for (const day of done) {
    // Only measure from the last day of each run.
    if (!done.has(addDays(day, 1))) best = Math.max(best, runEndingOn(done, day))
  }
  return best
}

export function countedDays(days: ReadonlyMap<string, DayDoc>): Set<string> {
  return new Set([...days].filter(([, day]) => dayProgress(day).counts).map(([key]) => key))
}

/**
 * True when the streak reaches back to the oldest loaded day, so it may continue
 * into days that have not been loaded yet.
 */
export function needsOlderDays(done: DoneDates, today: string, loadedFrom: string): boolean {
  const end = done.has(today) ? today : addDays(today, -1)
  const length = runEndingOn(done, end)
  return length > 0 && addDays(end, -(length - 1)) <= loadedFrom
}
