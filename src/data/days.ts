import {
  collection,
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
import type { DayDoc, Task } from '../types'

export type Days = ReadonlyMap<string, DayDoc>

export const dayRef = (uid: string, day: string) => doc(db, 'users', uid, 'days', day)

const daysBetweenKeys = (uid: string, from: string, to: string) =>
  query(
    collection(db, 'users', uid, 'days'),
    where(documentId(), '>=', from),
    where(documentId(), '<=', to),
  )

function toDays(snap: QuerySnapshot<DocumentData>): Days {
  return new Map(
    snap.docs.map((d) => {
      const data = d.data() as Partial<DayDoc>
      return [d.id, { tasks: data.tasks ?? [], completedHabitIds: data.completedHabitIds ?? [] }]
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

export function saveTasks(uid: string, day: string, tasks: Task[]): Promise<void> {
  return setDoc(dayRef(uid, day), { tasks }, { merge: true })
}
