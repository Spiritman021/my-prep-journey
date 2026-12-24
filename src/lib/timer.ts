import { SUBJECTS, type CompletedSession, type Subject, type TimerTask } from '../types'

export const MAX_FOCUS_MINUTES = 180
export const MAX_BREAK_MINUTES = 60
const MINUTE_MS = 60_000

interface ActiveTimer {
  phase: 'focus' | 'break'
  /** Chosen at the start, so saving the same session twice hits the same document. */
  sessionId: string
  subject: Subject
  focusMinutes: number
  breakMinutes: number
  startedAt: number
  /** Set when the timer belongs to a timetable task. */
  task: TimerTask | null
}

/** The remaining time is always derived from timestamps, never counted down. */
export type TimerState =
  | { status: 'idle' }
  | (ActiveTimer & { status: 'running'; endsAt: number })
  | (ActiveTimer & { status: 'paused'; remainingMs: number })

export const IDLE: TimerState = { status: 'idle' }

export interface TimerSettings {
  subject: Subject
  focusMinutes: number
  breakMinutes: number
  task: TimerTask | null
}

export function startTimer(settings: TimerSettings, sessionId: string, now: number): TimerState {
  return {
    ...settings,
    status: 'running',
    phase: 'focus',
    sessionId,
    startedAt: now,
    endsAt: now + settings.focusMinutes * MINUTE_MS,
  }
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state
  const { endsAt, ...rest } = state
  return { ...rest, status: 'paused', remainingMs: Math.max(0, endsAt - now) }
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'paused') return state
  const { remainingMs, ...rest } = state
  return { ...rest, status: 'running', endsAt: now + remainingMs }
}

export function remainingMs(state: TimerState, now: number): number {
  if (state.status === 'running') return Math.max(0, state.endsAt - now)
  return state.status === 'paused' ? state.remainingMs : 0
}

export interface Advance {
  state: TimerState
  /** Set only on the step where the focus phase finishes. */
  completed: CompletedSession | null
  /** The phase that just finished, used for the sound and message. */
  finished: 'focus' | 'break' | null
}

/** Moves past any phase that has ended, including while the page was closed. */
export function advanceTimer(state: TimerState, now: number): Advance {
  let current = state
  let completed: CompletedSession | null = null
  let finished: Advance['finished'] = null

  while (current.status === 'running' && now >= current.endsAt) {
    finished = current.phase
    if (current.phase === 'focus') {
      completed = {
        id: current.sessionId,
        subject: current.subject,
        minutes: current.focusMinutes,
        startedAt: current.startedAt,
        endedAt: current.endsAt,
        task: current.task,
      }
      current =
        current.breakMinutes > 0
          ? {
              ...current,
              phase: 'break',
              startedAt: current.endsAt,
              endsAt: current.endsAt + current.breakMinutes * MINUTE_MS,
            }
          : IDLE
    } else {
      current = IDLE
    }
  }
  return { state: current, completed, finished }
}

/**
 * The session for a task marked done before its timer ended: only the whole minutes
 * studied so far. Null when that is less than a minute.
 */
export function finishEarly(state: TimerState, now: number): CompletedSession | null {
  if (state.status === 'idle' || state.phase !== 'focus') return null
  const studiedMs = state.focusMinutes * MINUTE_MS - remainingMs(state, now)
  const minutes = Math.floor(studiedMs / MINUTE_MS)
  if (minutes < 1) return null
  const { sessionId: id, subject, startedAt, task } = state
  return { id, subject, minutes, startedAt, endedAt: now, task }
}

export function formatClock(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`
}

export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (hours === 0) return `${minutes} min`
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}

function parseTask(value: unknown): TimerTask | null {
  const t = (value ?? {}) as Record<string, unknown>
  return typeof t.id === 'string' && typeof t.text === 'string' && typeof t.date === 'string'
    ? {
        id: t.id,
        text: t.text,
        date: t.date,
        goalId: typeof t.goalId === 'string' ? t.goalId : null,
      }
    : null
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Reads a saved timer. Anything unreadable or unexpected becomes an idle timer. */
export function parseTimer(json: string | null): TimerState {
  if (!json) return IDLE
  try {
    const t = JSON.parse(json) as Record<string, unknown>
    const valid =
      (t.phase === 'focus' || t.phase === 'break') &&
      typeof t.sessionId === 'string' &&
      SUBJECTS.includes(t.subject as Subject) &&
      isNumber(t.focusMinutes) &&
      isNumber(t.breakMinutes) &&
      isNumber(t.startedAt) &&
      ((t.status === 'running' && isNumber(t.endsAt)) ||
        (t.status === 'paused' && isNumber(t.remainingMs)))
    return valid ? ({ ...t, task: parseTask(t.task) } as unknown as TimerState) : IDLE
  } catch {
    return IDLE
  }
}
