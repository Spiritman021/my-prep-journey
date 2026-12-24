import { useEffect, useRef } from 'react'
import type { Days } from '../data/days'
import { saveItem } from '../data/items'
import { addPlanTasks } from '../data/plan'
import { dueRepeats, lastPlanDay } from '../lib/repeats'
import type { RepeatingTask } from '../types'
import { useItems } from './useItems'

/** Listens to the repeating tasks and adds them to new days as those come into view. */
export function useRepeats(
  uid: string,
  today: string,
  days: Days | undefined,
  watchSave: (save: Promise<unknown>) => void,
): RepeatingTask[] {
  const { data } = useItems<RepeatingTask>(uid, 'repeats')
  // Each fill is tried once, so a refused save cannot start an endless loop.
  const tried = useRef(new Set<string>())

  useEffect(() => {
    if (!data || !days) return
    const last = lastPlanDay(today)
    const behind = data.filter((r) => r.filledTo < last && !tried.current.has(`${r.id}/${last}`))
    if (behind.length === 0) return
    for (const repeat of behind) tried.current.add(`${repeat.id}/${last}`)
    for (const [day, tasks] of dueRepeats(behind, days, today)) watchSave(addPlanTasks(uid, day, tasks))
    for (const repeat of behind) watchSave(saveItem(uid, 'repeats', { ...repeat, filledTo: last }))
  }, [data, days, today, uid, watchSave])

  return data ?? []
}
