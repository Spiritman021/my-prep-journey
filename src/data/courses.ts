import { collection, onSnapshot, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase'
import type { Course } from '../types'

/** Class lists that every user sees. They are saved with `npm run save:classes`. */
export function watchCourses(
  onData: (courses: Course[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'courses'),
    (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Course)),
    onError,
  )
}
