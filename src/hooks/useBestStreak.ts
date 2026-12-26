import { useEffect, useRef } from 'react'
import { saveBestStreak } from '../data/profile'

interface BestStreakInput {
  uid: string
  /** The saved record. */
  saved: number
  /** The longest streak in all the days, or null while they are loading. */
  longest: number | null
}

/** Keeps the saved record in step with the days, and returns the best to show. */
export function useBestStreak({ uid, saved, longest }: BestStreakInput) {
  // A value the server refused is not sent again, so a failure cannot repeat forever.
  const refused = useRef<number | null>(null)
  const latest = useRef({ saved, longest })
  useEffect(() => {
    const before = latest.current
    latest.current = { saved, longest }
    if (longest === null || longest === saved || refused.current === longest) return
    // Taking back a mark, or adding tasks, can undo the record that those days had set.
    const undone =
      before.longest !== null &&
      longest < before.longest &&
      Math.max(saved, before.saved) === before.longest
    if (longest < saved && !undone) return
    saveBestStreak(uid, longest).catch(() => {
      refused.current = longest
    })
  }, [uid, longest, saved])

  return Math.max(saved, longest ?? 0)
}
