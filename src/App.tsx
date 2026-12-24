import type { User } from 'firebase/auth'
import { useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { Header } from './components/Header'
import { Landing } from './components/Landing'
import { NotificationProvider, useNotify } from './components/Notifications'
import { OfflineBanner } from './components/OfflineBanner'
import { Onboarding } from './components/Onboarding'
import { ErrorNotice, Loading } from './components/ui'
import { deleteAccountAndData } from './data/account'
import { isFirebaseConfigured } from './firebase'
import { useAuthUser } from './hooks/useAuthUser'
import { useProfile } from './hooks/useProfile'
import { dataErrorMessage } from './lib/errors'

export function App() {
  if (!isFirebaseConfigured) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <h1 className="mb-4 text-2xl font-bold">Firebase is not set up yet</h1>
        <p>
          Copy <code>.env.example</code> to <code>.env</code>, fill in your Firebase values, then
          restart the app. The README has the steps.
        </p>
      </main>
    )
  }
  return (
    <NotificationProvider>
      <OfflineBanner />
      <SignedInOrOut />
    </NotificationProvider>
  )
}

function SignedInOrOut() {
  const user = useAuthUser()
  const { showError } = useNotify()
  const [deleting, setDeleting] = useState(false)

  // The dashboard is unmounted first, so no listener reacts to its data disappearing.
  const deleteAccount = async (target: User) => {
    setDeleting(true)
    try {
      await deleteAccountAndData(target)
      window.location.replace('/')
    } catch {
      setDeleting(false)
      showError('Your account was not fully deleted. Check your connection and try again.')
    }
  }

  if (deleting) return <PageLoading label="Deleting your account and data…" visible />
  if (user === undefined) return <PageLoading label="Loading" />
  if (user === null) return <Landing />
  return <SignedIn key={user.uid} user={user} onDeleteConfirmed={() => void deleteAccount(user)} />
}

function SignedIn({ user, onDeleteConfirmed }: { user: User; onDeleteConfirmed: () => void }) {
  const profile = useProfile(user)
  return (
    <>
      <Header user={user} onDeleteConfirmed={onDeleteConfirmed} />
      {profile.loading ? (
        <PageLoading label="Loading your dashboard" />
      ) : profile.data === undefined ? (
        <main className="mx-auto max-w-md px-4 py-8">
          <ErrorNotice message={dataErrorMessage(profile.error)} onRetry={profile.retry} />
        </main>
      ) : profile.data.examName === '' ? (
        <Onboarding uid={user.uid} profile={profile.data} />
      ) : (
        <Dashboard uid={user.uid} profile={profile.data} />
      )}
    </>
  )
}

function PageLoading({ label, visible = false }: { label: string; visible?: boolean }) {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      {visible && <p className="mb-4 text-lg font-medium">{label}</p>}
      <Loading label={label} />
    </main>
  )
}
