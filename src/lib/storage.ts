import type { CompletedSession } from '../types'
import { type TimerState, parseTimer } from './timer'

const timerKey = (uid: string) => `mpj:timer:${uid}`
const unsavedKey = (uid: string) => `mpj:unsaved-sessions:${uid}`
const carryOverKey = (uid: string) => `mpj:carry-over-dismissed:${uid}`

export const isTimerKey = (key: string | null, uid: string) => key === timerKey(uid)

export const loadTimer = (uid: string): TimerState => parseTimer(localStorage.getItem(timerKey(uid)))

export function storeTimer(uid: string, state: TimerState): void {
  if (state.status === 'idle') localStorage.removeItem(timerKey(uid))
  else localStorage.setItem(timerKey(uid), JSON.stringify(state))
}

/** Finished sessions that the server has not confirmed yet. */
export function loadUnsavedSessions(uid: string): CompletedSession[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(unsavedKey(uid)) ?? '[]')
    return Array.isArray(list) ? (list as CompletedSession[]) : []
  } catch {
    return []
  }
}

function storeUnsavedSessions(uid: string, sessions: CompletedSession[]): void {
  if (sessions.length === 0) localStorage.removeItem(unsavedKey(uid))
  else localStorage.setItem(unsavedKey(uid), JSON.stringify(sessions))
}

export function addUnsavedSession(uid: string, session: CompletedSession): void {
  const others = loadUnsavedSessions(uid).filter((s) => s.id !== session.id)
  storeUnsavedSessions(uid, [...others, session])
}

export function removeUnsavedSession(uid: string, sessionId: string): void {
  storeUnsavedSessions(uid, loadUnsavedSessions(uid).filter((s) => s.id !== sessionId))
}

export const isCarryOverDismissed = (uid: string, day: string) =>
  localStorage.getItem(carryOverKey(uid)) === day

export const dismissCarryOver = (uid: string, day: string) =>
  localStorage.setItem(carryOverKey(uid), day)

export function clearUserStorage(uid: string): void {
  for (const key of [timerKey(uid), unsavedKey(uid), carryOverKey(uid)]) localStorage.removeItem(key)
}
