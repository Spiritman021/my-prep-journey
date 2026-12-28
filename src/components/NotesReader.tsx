import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import type { ClassNotes } from '../lib/notes'
import styles from '../notes.css?inline'
import { ErrorNotice, IconButton, Loading } from './ui'

interface NotesReaderProps {
  notes: ClassNotes
  onBack: () => void
}

export function NotesReader({ notes, onBack }: NotesReaderProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const html = useSubscription(
    useCallback<Subscribe<string>>(
      (onData, onError) => {
        let closed = false
        notes.load().then(
          (page) => !closed && onData(page),
          (error: unknown) => !closed && onError(error),
        )
        return () => {
          closed = true
        }
      },
      [notes],
    ),
  )
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line px-4 py-2">
        <IconButton icon="back" label="Back" onClick={onBack} />
        <h1 ref={heading} tabIndex={-1} className="min-w-0 truncate text-lg font-semibold outline-none">
          {notes.first === notes.last ? `Class ${notes.first} notes` : `Classes ${notes.first}–${notes.last} notes`}
        </h1>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {html.data !== undefined ? (
          <NoteSheet html={html.data} />
        ) : (
          <div className="mx-auto max-w-xl p-4">
            {html.loading ? (
              <Loading label="Loading the notes" />
            ) : (
              <ErrorNotice
                message="These notes could not be loaded. Check your connection and try again."
                onRetry={html.retry}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * The notes have their own styles for plain tags such as h2 and table. A shadow root keeps those
 * apart from the app's. The HTML is part of this project, so it is safe to insert.
 */
function NoteSheet({ html }: { html: string }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!host.current) return
    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>${styles}</style>${html}`
    // Links in the contents scroll there without adding steps to the browser's history.
    const onClick = (event: Event) => {
      const link = (event.target as Element).closest('a[href^="#"]')
      if (!link) return
      event.preventDefault()
      root.getElementById(link.getAttribute('href')!.slice(1))?.scrollIntoView()
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [html])
  return <div ref={host} />
}
