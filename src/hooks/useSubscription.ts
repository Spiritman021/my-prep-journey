import { useCallback, useEffect, useState } from 'react'

export type Subscribe<T> = (
  onData: (data: T) => void,
  onError: (error: unknown) => void,
) => () => void

export interface Subscription<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  retry: () => void
}

/**
 * Runs a live listener and unsubscribes on unmount. Pass a memoised `subscribe`: when it
 * changes, the old listener stops and its data is no longer returned.
 */
export function useSubscription<T>(subscribe: Subscribe<T>): Subscription<T> {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ source?: Subscribe<T>; data?: T; error?: unknown }>({})

  useEffect(
    () =>
      subscribe(
        (data) => setState({ source: subscribe, data }),
        (error) => setState({ source: subscribe, error }),
      ),
    [subscribe, attempt],
  )

  const retry = useCallback(() => {
    setState({})
    setAttempt((n) => n + 1)
  }, [])

  const isCurrent = state.source === subscribe
  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : undefined,
    loading: !isCurrent,
    retry,
  }
}
