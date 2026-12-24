import { saveExamDetails } from '../data/profile'
import type { UserProfile } from '../types'
import { ExamForm } from './ExamForm'
import { useNotify } from './Notifications'

export function Onboarding({ uid, profile }: { uid: string; profile: UserProfile }) {
  const { watchSave } = useNotify()
  const firstName = profile.displayName.split(' ')[0]
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-2xl font-bold">{firstName ? `Welcome, ${firstName}` : 'Welcome'}</h1>
      <p className="mt-2 mb-6 text-muted">
        Tell us what you are preparing for. You can change this at any time.
      </p>
      <ExamForm
        initial={profile}
        submitLabel="Start my journey"
        onSubmit={(details) => watchSave(saveExamDetails(uid, details))}
      />
    </main>
  )
}
