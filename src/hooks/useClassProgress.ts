import { useCallback, useMemo } from 'react'
import { watchClassMarks } from '../data/classMarks'
import type { Days } from '../data/days'
import { completionsByLesson } from '../lib/classes'
import type { ClassMarks } from '../types'
import { useSubscription, type Subscribe, type Subscription } from './useSubscription'

/** What the user has finished on any day, and what they ticked in the class lists. */
export function useClassProgress(uid: string, days: Subscription<Days>) {
  const marks = useSubscription(
    useCallback<Subscribe<ReadonlyMap<string, ClassMarks>>>(
      (onData, onError) => watchClassMarks(uid, onData, onError),
      [uid],
    ),
  )
  const completions = useMemo(() => completionsByLesson(days.data ?? []), [days.data])
  return {
    completions,
    marks: marks.data,
    error: days.error ?? marks.error,
    retry: () => {
      if (days.error !== undefined) days.retry()
      if (marks.error !== undefined) marks.retry()
    },
  }
}
