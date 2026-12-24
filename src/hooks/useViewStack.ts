import { useCallback, useEffect, useState } from 'react'

/**
 * Full-screen views on top of a page. Each one is also a step in the browser's history,
 * so the back button or gesture closes it instead of leaving the app.
 */
export function useViewStack<T>() {
  const [views, setViews] = useState<readonly T[]>([])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const { depth = 0 } = (event.state ?? {}) as { depth?: number }
      setViews((current) => current.slice(0, depth))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return {
    view: views[views.length - 1],
    open: (view: T) => {
      window.history.pushState({ depth: views.length + 1 }, '')
      setViews([...views, view])
    },
    replace: (view: T) => setViews([...views.slice(0, -1), view]),
    back: useCallback(() => window.history.back(), []),
    closeAll: () => {
      if (views.length > 0) window.history.go(-views.length)
    },
  }
}
