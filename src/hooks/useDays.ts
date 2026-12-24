import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchDays, watchDays, type Days } from '../data/days'
import { addDays } from '../lib/dates'
import { PLAN_DAYS } from '../lib/plan'
import { countedDays, needsOlderDays } from '../lib/streaks'
import { useOnline } from './useOnline'
import { useSubscription, type Subscribe } from './useSubscription'

const PAST_DAYS = 7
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
 * Listens to the last 7 days and the days that can be planned. Older days are fetched
 * once, a chunk at a time, and only while the streak is still unbroken at the edge of
 * what is loaded. Nothing exists before `joined`, the day the account was made.
 */
export function useDays(uid: string, today: string, joined: string) {
  const online = useOnline()
  const liveFrom = addDays(today, 1 - PAST_DAYS)
  const liveTo = addDays(today, PLAN_DAYS - 1)
  const live = useSubscription(
    useCallback<Subscribe<Days>>(
      (onData, onError) => watchDays(uid, liveFrom, liveTo, onData, onError),
      [uid, liveFrom, liveTo],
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

  const counted = useMemo(
    () => countedDays(new Map([...older.days, ...(live.data ?? [])])),
    [older.days, live.data],
  )

  const historyLoading =
    live.data !== undefined &&
    !older.failed &&
    joined < older.loadedFrom &&
    needsOlderDays(counted, today, older.loadedFrom)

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

  return { ...live, liveFrom, counted, historyLoading }
}
