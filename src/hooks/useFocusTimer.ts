import { useCallback, useEffect, useState } from 'react'
import { saveSession } from '../data/sessions'
import { isPermanentError } from '../lib/errors'
import { playChime, unlockSound } from '../lib/sound'
import {
  addUnsavedSession,
  isTimerKey,
  loadTimer,
  loadUnsavedSessions,
  removeUnsavedSession,
  storeTimer,
} from '../lib/storage'
import {
  IDLE,
  advanceTimer,
  finishEarly,
  formatMinutes,
  pauseTimer,
  remainingMs,
  resumeTimer,
  startTimer,
  type TimerSettings,
  type TimerState,
} from '../lib/timer'

/**
 * The timer lives in localStorage as timestamps, so it survives a refresh and is shared
 * between tabs. A finished session goes to a small "unsaved" list first and leaves it
 * only when the server confirms, so closing the tab at the wrong moment cannot lose it.
 */
export function useFocusTimer(uid: string, onSaveFailed: () => void) {
  const [state, setState] = useState<TimerState>(() => loadTimer(uid))
  const [now, setNow] = useState(() => Date.now())
  const [message, setMessage] = useState('')

  const change = useCallback(
    (next: TimerState) => {
      storeTimer(uid, next)
      setState(next)
      setNow(Date.now())
    },
    [uid],
  )

  const saveFinishedSessions = useCallback(() => {
    for (const session of loadUnsavedSessions(uid)) {
      saveSession(uid, session).then(
        () => removeUnsavedSession(uid, session.id),
        (error: unknown) => {
          if (isPermanentError(error)) removeUnsavedSession(uid, session.id)
          onSaveFailed()
        },
      )
    }
  }, [uid, onSaveFailed])

  /**
   * Finishes any phase that has ended. Two tabs may do this at the same moment, which is
   * safe: both save the same session under the same id.
   */
  const check = useCallback(() => {
    const time = Date.now()
    setNow(time)
    const before = loadTimer(uid)
    const result = advanceTimer(before, time)
    if (before.status === 'idle' || !result.finished) return
    if (result.completed) addUnsavedSession(uid, result.completed)
    change(result.state)
    void playChime(`${before.sessionId}:${result.finished}`)
    if (result.completed) {
      const { subject, minutes, task } = result.completed
      setMessage(
        task
          ? `Well done! “${task.text}” is done.`
          : `Well done! ${formatMinutes(minutes)} of ${subject} added.`,
      )
      saveFinishedSessions()
    } else {
      setMessage('Break over. Ready for the next session?')
    }
  }, [uid, change, saveFinishedSessions])

  useEffect(() => {
    setState(loadTimer(uid))
    saveFinishedSessions()
    check()
    const onStorage = (event: StorageEvent) => {
      if (isTimerKey(event.key, uid)) setState(loadTimer(uid))
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pointerdown', unlockSound, { once: true })
    window.addEventListener('keydown', unlockSound, { once: true })
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pointerdown', unlockSound)
      window.removeEventListener('keydown', unlockSound)
    }
  }, [uid, check, saveFinishedSessions])

  const endsAt = state.status === 'running' ? state.endsAt : null
  useEffect(() => {
    if (endsAt === null) return
    const display = window.setInterval(() => setNow(Date.now()), 250)
    // Browsers slow down repeating timers in background tabs far more than a single
    // timeout, so the end of a phase gets its own.
    const end = window.setTimeout(check, Math.max(0, endsAt - Date.now()) + 20)
    return () => {
      window.clearInterval(display)
      window.clearTimeout(end)
    }
  }, [endsAt, check])

  // Covers waking from sleep, when the timeout may still be waiting.
  useEffect(() => {
    if (endsAt !== null && now >= endsAt) check()
  }, [endsAt, now, check])

  return {
    state,
    remaining: remainingMs(state, now),
    message,
    start: (settings: TimerSettings) => {
      unlockSound()
      setMessage('')
      change(startTimer(settings, crypto.randomUUID(), Date.now()))
    },
    pause: () => change(pauseTimer(state, Date.now())),
    resume: () => {
      unlockSound()
      change(resumeTimer(state, Date.now()))
    },
    /**
     * Stops the timer of a task that is marked done, keeping the time studied. Returns
     * true when that also marks the task done, which needs at least a minute.
     */
    finishTask: (): boolean => {
      const session = finishEarly(loadTimer(uid), Date.now())
      if (session) addUnsavedSession(uid, session)
      change(IDLE)
      if (!session) return false
      setMessage(`Well done! ${formatMinutes(session.minutes)} of ${session.subject} added.`)
      saveFinishedSessions()
      return session.task !== null
    },
    reset: () => {
      setMessage('')
      change(IDLE)
    },
  }
}

export type FocusTimerControls = ReturnType<typeof useFocusTimer>
