import { useState } from 'react'
import { saveExamDetails } from '../data/profile'
import { examCountdown, formatDateKey } from '../lib/dates'
import type { UserProfile } from '../types'
import { ExamForm } from './ExamForm'
import { useNotify } from './Notifications'
import { Dialog, IconButton } from './ui'

interface ExamCountdownProps {
  uid: string
  profile: UserProfile
  today: string
}

export function ExamCountdown({ uid, profile, today }: ExamCountdownProps) {
  const [editing, setEditing] = useState(false)
  const { watchSave } = useNotify()
  const countdown = examCountdown(profile.examDate, today)
  const date = formatDateKey(profile.examDate, { day: 'numeric', month: 'long', year: 'numeric' })
  const dayWord = countdown.kind !== 'today' && countdown.days === 1 ? 'day' : 'days'

  return (
    <section
      aria-label="Exam countdown"
      className="flex min-w-0 items-start justify-between gap-3 rounded-2xl bg-hero lg:self-stretch p-5 text-on-hero sm:p-6"
    >
      <div className="min-w-0 lg:self-center">
        <h1 className="text-lg lg:text-2xl font-semibold break-words">{profile.examName}</h1>
        {countdown.kind === 'upcoming' && (
          <p className="my-1">
            <span className="text-5xl font-bold tabular-nums lg:text-8xl">{countdown.days}</span>{' '}
            <span className="text-xl font-medium lg:text-3xl">{dayWord} left</span>
          </p>
        )}
        {countdown.kind === 'today' && (
          <p className="my-1 text-3xl font-bold text-balance">Exam is today. All the best!</p>
        )}
        {countdown.kind === 'past' && (
          <p className="my-1 text-2xl font-bold text-balance">
            Exam was {countdown.days} {dayWord} ago. Set your next one.
          </p>
        )}
        <p>{date}</p>
      </div>
      <span className="rounded-xl bg-card">
        <IconButton icon="edit" label="Edit exam and daily goal" onClick={() => setEditing(true)} />
      </span>
      {editing && (
        <Dialog title="Exam and daily goal" onClose={() => setEditing(false)}>
          <ExamForm
            initial={profile}
            submitLabel="Save"
            onCancel={() => setEditing(false)}
            onSubmit={(details) => {
              watchSave(saveExamDetails(uid, details))
              setEditing(false)
            }}
          />
        </Dialog>
      )}
    </section>
  )
}
