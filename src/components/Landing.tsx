import { signInWithPopup } from 'firebase/auth'
import { useState } from 'react'
import { auth, googleProvider } from '../firebase'
import { signInErrorMessage } from '../lib/errors'
import { ThemeButton } from './ThemeButton'
import { Button, ErrorNotice } from './ui'

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 019.7 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 000 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export function Landing() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (e) {
      setError(signInErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-4">
      <div className="flex justify-end">
        <ThemeButton />
      </div>
      <main className="my-auto pb-20">
        <h1 className="text-4xl font-bold tracking-tight text-balance">My Prep Journey</h1>
        <p className="mt-4 text-lg text-muted">
          One calm page for your IBPS, SBI or RBI preparation: days left, your timetable, a
          timer for every task and your day streak.
        </p>
        <Button variant="primary" className="mt-8 w-full" disabled={busy} onClick={signIn}>
          <span className="rounded-full bg-white p-1">
            <GoogleLogo />
          </span>
          {busy ? 'Waiting for Google…' : 'Continue with Google'}
        </Button>
        {error && (
          <div className="mt-4">
            <ErrorNotice message={error} />
          </div>
        )}
      </main>
    </div>
  )
}
