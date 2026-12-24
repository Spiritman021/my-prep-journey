import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchDays, watchDays, type Days } from '../data/days'
import { addDays, toDateKey } from '../lib/dates'
import { doneDatesFor, needsOlderDays } from '../lib/streaks'
import type { Habit } from '../types'
import { useOnline } from './useOnline'
import { useSubscription, type Subscribe } from './useSubscription'

const LIVE_DAYS = 7
const OLDER_CHUNK_DAYS = 30

interface OlderDays {
  /** Which user and day this belongs to, so it is ignored after midnight. */
  key: string
  loadedFrom: string
  days: Days
  fromCache: boolean
  failed: boolean
}

/**
 * Listens to the last 7 days. Older days are fetched once, a chunk at a time, and only
 * while some habit's streak is still unbroken at the edge of what is loaded.
 */
export function useDays(uid: string, today: string, habits: Habit[] | undefined) {
  const online = useOnline()
  const liveFrom = addDays(today, 1 - LIVE_DAYS)
  const live = useSubscription(
    useCallback<Subscribe<Days>>(
      (onData, onError) => watchDays(uid, liveFrom, today, onData, onError),
      [uid, liveFrom, today],
    ),
  )

  const key = `${uid}/${today}`
  const [stored, setStored] = useState<OlderDays | null>(null)
  const older = useMemo<OlderDays>(
    () =>
      stored?.key === key
        ? stored
        : { key, loadedFrom: liveFrom, days: new Map(), fromCache: false, failed: false },
    [stored, key, liveFrom],
  )

  const completedByDay = useMemo(
    () =>
      new Map(
        [...older.days, ...(live.data ?? [])].map(([day, data]) => [day, data.completedHabitIds]),
      ),
    [older.days, live.data],
  )

  const historyLoading =
    live.data !== undefined &&
    !older.failed &&
    (habits ?? []).some(
      (habit) =>
        toDateKey(habit.createdAtMs) < older.loadedFrom &&
        needsOlderDays(doneDatesFor(habit.id, completedByDay), today, older.loadedFrom),
    )

  useEffect(() => {
    if (!historyLoading) return
    let active = true
    const from = addDays(older.loadedFrom, -OLDER_CHUNK_DAYS)
    fetchDays(uid, from, addDays(older.loadedFrom, -1)).then(
      (result) => {
        if (!active) return
        setStored({
          ...older,
          loadedFrom: from,
          days: new Map([...older.days, ...result.days]),
          fromCache: older.fromCache || result.fromCache,
        })
      },
      () => active && setStored({ ...older, failed: true }),
    )
    return () => {
      active = false
    }
  }, [historyLoading, older, uid])

  // The offline copy may be missing days, so load them again once back online.
  useEffect(() => {
    if (online) setStored((s) => (s && (s.fromCache || s.failed) ? null : s))
  }, [online])

  return { ...live, completedByDay, historyLoading }
}
