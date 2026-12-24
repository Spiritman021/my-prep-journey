import { useEffect, useRef } from 'react'
import { fetchDays } from '../data/days'
import { saveBestStreak } from '../data/profile'
import { addDays } from '../lib/dates'
import { countedDays, longestStreak } from '../lib/streaks'

interface BestStreakInput {
  uid: string
  today: string
  joined: string
  /** The saved record. */
  saved: number
  /** The current streak, or null while it is still loading. */
  current: number | null
  todayCounts: boolean
}

/** Keeps the saved record in step with the current streak, and returns the best to show. */
export function useBestStreak({ uid, today, joined, saved, current, todayCounts }: BestStreakInput) {
  // A value the server refused is not sent again, so a failure cannot repeat forever.
  const refused = useRef<number | null>(null)
  useEffect(() => {
    if (current === null || current <= saved || refused.current === current) return
    saveBestStreak(uid, current).catch(() => {
      refused.current = current
    })
  }, [uid, current, saved])

  /*
   * Adding tasks can take today back under 60%, which undoes a record set today. The saved
   * number cannot tell whether an older run was just as long, so measure the history.
   */
  const latest = useRef({ day: today, counts: todayCounts, saved, current })
  useEffect(() => {
    const before = latest.current
    latest.current = { day: today, counts: todayCounts, saved, current }
    const undone = before.day === today && before.counts && !todayCounts
    if (!undone || before.current === null || Math.max(saved, before.saved) !== before.current) return
    fetchDays(uid, joined, addDays(today, -1)).then(
      ({ days, fromCache }) => {
        if (fromCache || latest.current.counts) return
        return saveBestStreak(uid, longestStreak(countedDays(days)))
      },
    ).catch(() => {
      // The record stays one day too high until the streak next grows. Nothing is lost.
    })
  }, [uid, today, joined, saved, current, todayCounts])

  return Math.max(saved, current ?? 0)
}
