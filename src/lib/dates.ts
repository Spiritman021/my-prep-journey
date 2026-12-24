/**
 * All date keys are YYYY-MM-DD in Asia/Kolkata, whatever time zone the device is in.
 * India has a single fixed offset (UTC+5:30) and no daylight saving.
 */
const IST_OFFSET_MS = 330 * 60_000
const DAY_MS = 86_400_000

const keyToUtcMs = (key: string) => Date.parse(`${key}T00:00:00Z`)

export function toDateKey(ms: number): string {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10)
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const ms = keyToUtcMs(key)
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === key
}

export function addDays(key: string, days: number): string {
  return new Date(keyToUtcMs(key) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Whole days from one key to another. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((keyToUtcMs(to) - keyToUtcMs(from)) / DAY_MS)
}

/** The last `count` date keys, oldest first, ending with `today`. */
export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1))
}

export function msUntilNextDay(nowMs: number): number {
  return DAY_MS - ((nowMs + IST_OFFSET_MS) % DAY_MS)
}

export function formatDateKey(key: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(keyToUtcMs(key))
}

export type ExamCountdown =
  | { kind: 'upcoming'; days: number }
  | { kind: 'today' }
  | { kind: 'past'; days: number }

export function examCountdown(examDate: string, today: string): ExamCountdown {
  const days = daysBetween(today, examDate)
  if (days === 0) return { kind: 'today' }
  return days > 0 ? { kind: 'upcoming', days } : { kind: 'past', days: -days }
}
