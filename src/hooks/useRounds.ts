import { useCallback } from 'react'
import { watchRounds } from '../data/items'
import type { Round } from '../lib/practice'
import { useSubscription, type Subscribe } from './useSubscription'

/** Every finished round of one exercise. */
export function useRounds(uid: string, key: string) {
  return useSubscription(
    useCallback<Subscribe<Round[]>>(
      (onData, onError) => watchRounds(uid, key, onData, onError),
      [uid, key],
    ),
  )
}
