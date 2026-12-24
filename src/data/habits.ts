import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { addDays, toDateKey } from '../lib/dates'
import { doneDatesFor, longestStreak } from '../lib/streaks'
import type { Habit } from '../types'
import { dayRef, fetchDays } from './days'

export const MAX_HABIT_NAME_LENGTH = 60
export const MAX_ACTIVE_HABITS = 20

const habitsRef = (uid: string) => collection(db, 'users', uid, 'habits')
const habitRef = (uid: string, habitId: string) => doc(habitsRef(uid), habitId)

/** Active habits, oldest first. */
export function watchHabits(
  uid: string,
  onData: (habits: Habit[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(habitsRef(uid), where('archived', '==', false)),
    (snap) => {
      const habits = snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' })
        return {
          id: d.id,
          name: data.name as string,
          archived: data.archived as boolean,
          bestStreak: data.bestStreak as number,
          createdAtMs: (data.createdAt as Timestamp).toMillis(),
        }
      })
      habits.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id))
      onData(habits)
    },
    onError,
  )
}

export function addHabit(uid: string, name: string): Promise<void> {
  return setDoc(doc(habitsRef(uid)), {
    name,
    archived: false,
    bestStreak: 0,
    createdAt: serverTimestamp(),
  })
}

export function renameHabit(uid: string, habitId: string, name: string): Promise<void> {
  return updateDoc(habitRef(uid, habitId), { name })
}

export function archiveHabit(uid: string, habitId: string): Promise<void> {
  return updateDoc(habitRef(uid, habitId), { archived: true })
}

/** Ticks the habit and, if this is a new record, raises its best streak with it. */
export function tickHabit(uid: string, day: string, habit: Habit, newStreak: number): Promise<void> {
  const batch = writeBatch(db)
  batch.set(dayRef(uid, day), { completedHabitIds: arrayUnion(habit.id) }, { merge: true })
  if (newStreak > habit.bestStreak) {
    batch.update(habitRef(uid, habit.id), { bestStreak: newStreak })
  }
  return batch.commit()
}

export function untickHabit(uid: string, day: string, habitId: string): Promise<void> {
  return setDoc(dayRef(uid, day), { completedHabitIds: arrayRemove(habitId) }, { merge: true })
}

/**
 * Unticking today can undo a record that today's tick had set. The stored number alone
 * cannot tell whether an older run was just as long, so measure the habit's history.
 * Needed only when the record equals the streak being undone, which is rare.
 */
export async function recalculateBestStreak(
  uid: string,
  today: string,
  habit: Habit,
  isTickedAgain: () => boolean,
): Promise<void> {
  const { days, fromCache } = await fetchDays(uid, toDateKey(habit.createdAtMs), addDays(today, -1))
  if (fromCache || isTickedAgain()) return
  const completed = new Map([...days].map(([day, data]) => [day, data.completedHabitIds]))
  const best = longestStreak(doneDatesFor(habit.id, completed))
  if (best !== habit.bestStreak) await updateDoc(habitRef(uid, habit.id), { bestStreak: best })
}
