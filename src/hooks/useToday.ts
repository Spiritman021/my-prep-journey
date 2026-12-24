import { useEffect, useState } from 'react'
import { msUntilNextDay, toDateKey } from '../lib/dates'

/** Today's date key in India. Updates at midnight and when the tab is reopened. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey(Date.now()))

  useEffect(() => {
    let timeout: number
    const refresh = () => {
      window.clearTimeout(timeout)
      setToday(toDateKey(Date.now()))
      timeout = window.setTimeout(refresh, msUntilNextDay(Date.now()) + 50)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return today
}
