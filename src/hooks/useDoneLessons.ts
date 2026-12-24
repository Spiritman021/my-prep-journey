import { useCallback, useMemo } from 'react'
import { watchDays, type Days } from '../data/days'
import { doneLessonKeys } from '../lib/classes'
import { addDays } from '../lib/dates'
import { useSubscription, type Subscribe } from './useSubscription'

/**
 * Classes the user has finished on any day. `recent` starts at `recentFrom`; the days before
 * that, back to when the account was made, are loaded here.
 */
export function useDoneLessons(uid: string, joined: string, recentFrom: string, recent: Days | undefined) {
  const older = useSubscription(
    useCallback<Subscribe<Days>>(
      (onData, onError) => watchDays(uid, joined, addDays(recentFrom, -1), onData, onError),
      [uid, joined, recentFrom],
    ),
  )
  const keys = useMemo(
    () => doneLessonKeys([...(older.data?.values() ?? []), ...(recent?.values() ?? [])]),
    [older.data, recent],
  )
  return { keys, error: older.error, retry: older.retry }
}
