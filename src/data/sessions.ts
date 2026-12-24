import {
  Timestamp,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { toDateKey } from '../lib/dates'
import { isMissingOrRefused } from '../lib/errors'
import type { StudyTime } from '../lib/report'
import type { CompletedSession } from '../types'
import { dayRef } from './days'
import { goalRef, goalTaskPath } from './goals'

const sessionsRef = (uid: string) => collection(db, 'users', uid, 'sessions')

export function watchMinutesOn(
  uid: string,
  day: string,
  onData: (minutes: number) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(sessionsRef(uid), where('date', '==', day)),
    (snap) => onData(snap.docs.reduce((sum, d) => sum + (d.data().minutes as number), 0)),
    onError,
  )
}

export function watchSessionsBetween(
  uid: string,
  from: string,
  to: string,
  onData: (sessions: StudyTime[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(sessionsRef(uid), where('date', '>=', from), where('date', '<=', to)),
    (snap) => onData(snap.docs.map((d) => d.data() as StudyTime)),
    onError,
  )
}

/**
 * The document id and every field come from the session itself, so saving it again
 * writes the same document. A session counts on the day it finished. If it was started
 * from the timetable, that task is marked done in the same step.
 */
export async function saveSession(uid: string, session: CompletedSession): Promise<void> {
  const batch = writeBatch(db)
  batch.set(doc(sessionsRef(uid), session.id), {
    subject: session.subject,
    minutes: session.minutes,
    date: toDateKey(session.endedAt),
    startedAt: Timestamp.fromMillis(session.startedAt),
    endedAt: Timestamp.fromMillis(session.endedAt),
  })
  if (session.task) {
    const { id, date } = session.task
    batch.set(dayRef(uid, date), { doneTaskIds: arrayUnion(id) }, { merge: true })
  }
  const saves: Promise<void>[] = [batch.commit()]

  // Saved separately: if the mini goal was deleted meanwhile, the session must still count.
  if (session.task?.goalId) {
    const { id, goalId } = session.task
    saves.push(
      updateDoc(goalRef(uid, goalId), goalTaskPath(id), true).catch((error: unknown) => {
        if (!isMissingOrRefused(error)) throw error
      }),
    )
  }
  await Promise.all(saves)
}
