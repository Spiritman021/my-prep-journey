import { useCallback, useMemo } from 'react'
import { watchDays, type Days } from '../data/days'
import { addDays } from '../lib/dates'
import { PLAN_DAYS } from '../lib/plan'
import { countedDays } from '../lib/streaks'
import { useSubscription, type Subscribe } from './useSubscription'

/**
 * Listens to every day from `joined`, the day the account was made, or at least the last 7
 * days, to the last day that can be planned. Earlier days can still be marked, which can change the streak and the classes.
 */
export function useDays(uid: string, today: string, joined: string) {
  const weekAgo = addDays(today, -6)
  const from = joined < weekAgo ? joined : weekAgo
  const to = addDays(today, PLAN_DAYS - 1)
  const days = useSubscription(
    useCallback<Subscribe<Days>>(
      (onData, onError) => watchDays(uid, from, to, onData, onError),
      [uid, from, to],
    ),
  )
  const counted = useMemo(() => countedDays(days.data ?? new Map()), [days.data])
  return { ...days, counted }
}
