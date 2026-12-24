import { useCallback } from 'react'
import { useDays } from '../hooks/useDays'
import { useFocusTimer } from '../hooks/useFocusTimer'
import { useToday } from '../hooks/useToday'
import { toDateKey } from '../lib/dates'
import type { UserProfile } from '../types'
import { DayStreak } from './DayStreak'
import { ExamCountdown } from './ExamCountdown'
import { FocusTimer } from './FocusTimer'
import { useNotify } from './Notifications'
import { Timetable } from './Timetable'

export function Dashboard({ uid, profile }: { uid: string; profile: UserProfile }) {
  const { showError } = useNotify()
  const today = useToday()
  const joined = toDateKey(profile.createdAt.toMillis())
  const days = useDays(uid, today, joined)
  const onSaveFailed = useCallback(
    () => showError('Your focus session could not be saved.'),
    [showError],
  )
  const timer = useFocusTimer(uid, onSaveFailed)

  return (
    <main className="mx-auto grid max-w-5xl gap-4 px-4 pb-10 lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="lg:col-span-2">
        <ExamCountdown uid={uid} profile={profile} today={today} />
      </div>
      <Timetable uid={uid} today={today} days={days} timer={timer} />
      <div className="grid min-w-0 gap-4 lg:gap-6">
        <FocusTimer uid={uid} today={today} goalMinutes={profile.dailyGoalMinutes} timer={timer} />
        <DayStreak
          uid={uid}
          today={today}
          joined={joined}
          savedBest={profile.bestStreak ?? 0}
          days={days}
        />
      </div>
    </main>
  )
}
