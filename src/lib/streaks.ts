import { addDays } from './dates'

/** Date keys on which a habit was completed. */
export type DoneDates = ReadonlySet<string>

/** Length of the unbroken run that ends on `end`, inclusive. */
function runEndingOn(done: DoneDates, end: string): number {
  let length = 0
  for (let day = end; done.has(day); day = addDays(day, -1)) length++
  return length
}

/**
 * Current streak. If today is not ticked yet, the streak is still the run up to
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

export function doneDatesFor(
  habitId: string,
  completedByDay: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const done = new Set<string>()
  for (const [day, habitIds] of completedByDay) if (habitIds.includes(habitId)) done.add(day)
  return done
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
