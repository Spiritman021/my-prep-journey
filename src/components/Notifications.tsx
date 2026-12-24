import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Button } from './ui'

interface Notify {
  showError: (message: string) => void
  /** Watches a save that is not awaited: offline saves finish only once back online. */
  watchSave: (save: Promise<unknown>) => void
}

const NotifyContext = createContext<Notify | null>(null)

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')

  const showError = useCallback((text: string) => setMessage(text), [])
  const watchSave = useCallback((save: Promise<unknown>) => {
    save.catch(() => setMessage('That change could not be saved and was undone. Please try again.'))
  }, [])
  const value = useMemo(() => ({ showError, watchSave }), [showError, watchSave])

  return (
    <NotifyContext value={value}>
      {children}
      {message && (
        <div className="fixed inset-x-0 bottom-0 z-10 p-4">
          <div
            role="alert"
            className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-danger bg-danger-soft p-3 pl-4 text-danger shadow-lg"
          >
            <p>{message}</p>
            <Button onClick={() => setMessage('')}>Dismiss</Button>
          </div>
        </div>
      )}
    </NotifyContext>
  )
}

export function useNotify(): Notify {
  const value = useContext(NotifyContext)
  if (!value) throw new Error('useNotify must be used inside NotificationProvider')
  return value
}
