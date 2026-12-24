import { useCallback, useMemo } from 'react'
import { watchClassMarks } from '../data/classMarks'
import { watchDays, type Days } from '../data/days'
import { completionsByLesson } from '../lib/classes'
import { addDays } from '../lib/dates'
import type { ClassMarks } from '../types'
import { useSubscription, type Subscribe } from './useSubscription'

/**
 * What the user has finished on any day, and what they ticked in the class lists. `recent`
 * starts at `recentFrom`; the days before that, back to when the account was made, are
 * loaded here.
 */
export function useClassProgress(uid: string, joined: string, recentFrom: string, recent: Days | undefined) {
  const older = useSubscription(
    useCallback<Subscribe<Days>>(
      (onData, onError) => watchDays(uid, joined, addDays(recentFrom, -1), onData, onError),
      [uid, joined, recentFrom],
    ),
  )
  const marks = useSubscription(
    useCallback<Subscribe<ReadonlyMap<string, ClassMarks>>>(
      (onData, onError) => watchClassMarks(uid, onData, onError),
      [uid],
    ),
  )
  const completions = useMemo(
    () => completionsByLesson([...(older.data ?? []), ...(recent ?? [])]),
    [older.data, recent],
  )
  return {
    completions,
    marks: marks.data,
    error: older.error ?? marks.error,
    retry: () => {
      if (older.error !== undefined) older.retry()
      if (marks.error !== undefined) marks.retry()
    },
  }
}
