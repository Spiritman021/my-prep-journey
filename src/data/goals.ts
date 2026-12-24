import {
  collection,
  deleteDoc,
  doc,
  FieldPath,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { sortGoals, type GoalDetails } from '../lib/goals'
import type { Goal } from '../types'

const goalsRef = (uid: string) => collection(db, 'users', uid, 'goals')

export const goalRef = (uid: string, goalId: string) => doc(goalsRef(uid), goalId)

/** Where a goal records whether one of its tasks is done. */
export const goalTaskPath = (taskId: string) => new FieldPath('tasks', taskId)

export function watchGoals(
  uid: string,
  onData: (goals: Goal[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    goalsRef(uid),
    (snap) =>
      onData(
        sortGoals(
          snap.docs.map((d) => ({
            id: d.id,
            // Goals made by earlier versions have neither of these.
            subject: '',
            tasks: {},
            ...(d.data() as Omit<Goal, 'id' | 'subject' | 'tasks'>),
          })),
        ),
      ),
    onError,
  )
}

export function addGoal(uid: string, { text, subject, date }: GoalDetails): Promise<void> {
  return setDoc(doc(goalsRef(uid)), { text, subject, date, done: false })
}

export function updateGoal(
  uid: string,
  goalId: string,
  changes: Partial<Pick<Goal, 'text' | 'subject' | 'date' | 'done'>>,
): Promise<void> {
  return updateDoc(goalRef(uid, goalId), changes)
}

export function deleteGoal(uid: string, goalId: string): Promise<void> {
  return deleteDoc(goalRef(uid, goalId))
}
