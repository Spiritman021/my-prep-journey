import {
  collection,
  deleteField,
  doc,
  documentId,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  type DocumentData,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { sortPlan } from '../lib/plan'
import type { DayDoc, PlanTask } from '../types'

export type Days = ReadonlyMap<string, DayDoc>

export const dayRef = (uid: string, day: string) => doc(db, 'users', uid, 'days', day)

const daysBetweenKeys = (uid: string, from: string, to: string) =>
  query(
    collection(db, 'users', uid, 'days'),
    where(documentId(), '>=', from),
    where(documentId(), '<=', to),
  )

/** The timetable is stored as a map from task id to task, so ids are always unique. */
type StoredTask = Omit<PlanTask, 'id'>

function toDays(snap: QuerySnapshot<DocumentData>): Days {
  return new Map(
    snap.docs.map((d) => {
      const data = d.data()
      const plan = Object.entries((data.plan ?? {}) as Record<string, StoredTask>)
      return [
        d.id,
        {
          plan: sortPlan(plan.map(([id, task]) => ({ id, ...task }))),
          doneTaskIds: (data.doneTaskIds ?? []) as string[],
        },
      ]
    }),
  )
}

export function watchDays(
  uid: string,
  from: string,
  to: string,
  onData: (days: Days) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(daysBetweenKeys(uid, from, to), (snap) => onData(toDays(snap)), onError)
}

export async function fetchDays(
  uid: string,
  from: string,
  to: string,
): Promise<{ days: Days; fromCache: boolean }> {
  const snap = await getDocs(daysBetweenKeys(uid, from, to))
  return { days: toDays(snap), fromCache: snap.metadata.fromCache }
}

/** Adds or replaces only these tasks, so edits from two devices do not undo each other. */
export function savePlanTasks(uid: string, day: string, tasks: PlanTask[]): Promise<void> {
  const plan = Object.fromEntries(
    tasks.map(({ id, text, subject, minutes, time }) => [id, { text, subject, minutes, time }]),
  )
  return setDoc(dayRef(uid, day), { plan }, { merge: true })
}

export function deletePlanTask(uid: string, day: string, taskId: string): Promise<void> {
  return setDoc(dayRef(uid, day), { plan: { [taskId]: deleteField() } }, { merge: true })
}
