import { useCallback } from 'react'
import { watchHabits } from '../data/habits'
import { useDays } from '../hooks/useDays'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import { useToday } from '../hooks/useToday'
import type { Habit, UserProfile } from '../types'
import { DailyTasks } from './DailyTasks'
import { ExamCountdown } from './ExamCountdown'
import { FocusTimer } from './FocusTimer'
import { StreakTracker } from './StreakTracker'

export function Dashboard({ uid, profile }: { uid: string; profile: UserProfile }) {
  const today = useToday()
  const habits = useSubscription(
    useCallback<Subscribe<Habit[]>>((onData, onError) => watchHabits(uid, onData, onError), [uid]),
  )
  const days = useDays(uid, today, habits.data)

  return (
    <main className="mx-auto grid max-w-5xl gap-4 px-4 pb-10 lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="lg:col-span-2">
        <ExamCountdown uid={uid} profile={profile} today={today} />
      </div>
      <DailyTasks uid={uid} today={today} days={days} />
      <div className="lg:row-span-2">
        <FocusTimer uid={uid} today={today} goalMinutes={profile.dailyGoalMinutes} />
      </div>
      <StreakTracker uid={uid} today={today} habits={habits} days={days} />
    </main>
  )
}
