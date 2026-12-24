import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { ClassMarks } from '../types'

const marksRef = (uid: string) => collection(db, 'users', uid, 'classes')

/** What the user ticked or undid in each class list, by course id. */
export function watchClassMarks(
  uid: string,
  onData: (marks: ReadonlyMap<string, ClassMarks>) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    marksRef(uid),
    (snap) =>
      onData(new Map(snap.docs.map((d) => [d.id, { done: [], ignoredTaskIds: [], ...d.data() }]))),
    onError,
  )
}

export function markClassDone(uid: string, courseId: string, title: string): Promise<void> {
  return setDoc(doc(marksRef(uid), courseId), { done: arrayUnion(title) }, { merge: true })
}

/** `taskIds` are finished tasks that must no longer count for this class. */
export function unmarkClass(
  uid: string,
  courseId: string,
  title: string,
  taskIds: readonly string[],
): Promise<void> {
  return setDoc(
    doc(marksRef(uid), courseId),
    { done: arrayRemove(title), ignoredTaskIds: arrayUnion(...taskIds) },
    { merge: true },
  )
}
