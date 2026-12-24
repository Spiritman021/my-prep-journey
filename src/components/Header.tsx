import { signOut, type User } from 'firebase/auth'
import { useState } from 'react'
import { confirmUser } from '../data/signIn'
import { auth } from '../firebase'
import { useOnline } from '../hooks/useOnline'
import { signInErrorMessage } from '../lib/errors'
import { DownloadApp } from './DownloadApp'
import { InstallButton } from './InstallButton'
import { ThemeButton } from './ThemeButton'
import { Button, Dialog, ErrorNotice, IconButton } from './ui'

interface HeaderProps {
  user: User
  /** Called once the user has confirmed and proved who they are. */
  onDeleteConfirmed: () => void
}

export function Header({ user, onDeleteConfirmed }: HeaderProps) {
  const [open, setOpen] = useState(false)
  return (
    <header className="mx-auto flex max-w-5xl items-center gap-1 px-4 py-3">
      <p className="mr-auto text-lg font-bold">My Prep Journey</p>
      <InstallButton />
      <ThemeButton />
      <IconButton icon="person" label="Account" onClick={() => setOpen(true)} />
      {open && (
        <AccountDialog user={user} onClose={() => setOpen(false)} onDeleteConfirmed={onDeleteConfirmed} />
      )}
    </header>
  )
}

function AccountDialog({ user, onDeleteConfirmed, onClose }: HeaderProps & { onClose: () => void }) {
  const online = useOnline()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirmDelete = async () => {
    setBusy(true)
    setError(null)
    try {
      await confirmUser(user)
      onDeleteConfirmed()
    } catch (e) {
      setError(signInErrorMessage(e))
      setBusy(false)
    }
  }

  if (confirming) {
    return (
      <Dialog title="Delete your account and data?" onClose={onClose}>
        <p>
          This permanently deletes everything you have saved here, including your exam details, goals,
          timetables, streak, study time, mock tests, mistakes and syllabus. It cannot be undone.
        </p>
        <p className="mt-3 text-muted">
          Google will ask you to choose your account once more, to confirm it is you.
        </p>
        {!online && <p className="mt-3 font-medium">Connect to the internet to delete your account.</p>}
        {error && (
          <div className="mt-4">
            <ErrorNotice message={error} />
          </div>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
          <Button variant="danger" disabled={busy || !online} onClick={confirmDelete}>
            {busy ? 'Waiting for Google…' : 'Delete everything'}
          </Button>
          <Button autoFocus disabled={busy} onClick={onClose}>
            Keep my account
          </Button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Account" onClose={onClose}>
      <p className="font-medium">{user.displayName}</p>
      <p className="break-all text-muted">{user.email}</p>
      <div className="mt-6 flex flex-col gap-3">
        <DownloadApp />
        <Button onClick={() => void signOut(auth)}>Sign out</Button>
        <Button variant="quiet" className="text-danger!" onClick={() => setConfirming(true)}>
          Delete my account and data
        </Button>
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  )
}
