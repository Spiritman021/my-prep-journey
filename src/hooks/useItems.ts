import { useCallback } from 'react'
import { watchItems, type ItemKind } from '../data/items'
import { useSubscription, type Subscribe } from './useSubscription'

export function useItems<T extends { id: string }>(uid: string, kind: ItemKind) {
  return useSubscription(
    useCallback<Subscribe<T[]>>(
      (onData, onError) => watchItems<T>(uid, kind, onData, onError),
      [uid, kind],
    ),
  )
}
