import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { sortGoals, type GoalDetails } from '../lib/goals'
import type { Goal } from '../types'

const goalsRef = (uid: string) => collection(db, 'users', uid, 'goals')

export function watchGoals(
  uid: string,
  onData: (goals: Goal[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    goalsRef(uid),
    (snap) =>
      onData(sortGoals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) })))),
    onError,
  )
}

export function addGoal(uid: string, { text, date }: GoalDetails): Promise<void> {
  return setDoc(doc(goalsRef(uid)), { text, date, done: false })
}

export function updateGoal(
  uid: string,
  goalId: string,
  changes: Partial<Omit<Goal, 'id'>>,
): Promise<void> {
  return updateDoc(doc(goalsRef(uid), goalId), changes)
}

export function deleteGoal(uid: string, goalId: string): Promise<void> {
  return deleteDoc(doc(goalsRef(uid), goalId))
}
