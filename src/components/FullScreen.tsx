import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface FullScreenProps {
  label: string
  onBack: () => void
  /** The browser closed it without asking first. */
  onClosed: () => void
  children: ReactNode
}

/** Covers the page. Use it with `useViewStack`, so the back button closes it. */
export function FullScreen({ label, onBack, onClosed, children }: FullScreenProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onBack()
      }}
      onClose={(event) => {
        // In development React closes it and opens it again at once, so it may be open here.
        if (!event.currentTarget.open) onClosed()
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-page pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-ink"
    >
      {children}
    </dialog>
  )
}
