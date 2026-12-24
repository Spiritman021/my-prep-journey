import type { User } from 'firebase/auth'
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { ExamDetails, UserProfile } from '../types'

const DEFAULT_GOAL_MINUTES = 240

const profileRef = (uid: string) => doc(db, 'users', uid)

export function watchProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    profileRef(uid),
    (snap) => onData(snap.exists() ? (snap.data() as UserProfile) : null),
    onError,
  )
}

/** Creates the profile, only if there is none yet. */
export async function createProfileIfMissing(user: User): Promise<void> {
  await runTransaction(db, async (tx) => {
    const ref = profileRef(user.uid)
    if ((await tx.get(ref)).exists()) return
    const photoURL = user.photoURL ?? ''
    tx.set(ref, {
      displayName: (user.displayName ?? '').slice(0, 200),
      email: user.email ?? '',
      photoURL: photoURL.length <= 2048 ? photoURL : '',
      examName: '',
      examDate: '',
      dailyGoalMinutes: DEFAULT_GOAL_MINUTES,
      bestStreak: 0,
      createdAt: serverTimestamp(),
    })
  })
}

export function saveExamDetails(uid: string, details: ExamDetails): Promise<void> {
  return updateDoc(profileRef(uid), { ...details })
}

export function saveBestStreak(uid: string, bestStreak: number): Promise<void> {
  return updateDoc(profileRef(uid), { bestStreak })
}
