import type { User } from 'firebase/auth'
import {
  collection,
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
const DEFAULT_HABITS = [
  { id: 'default-1', name: '1 mock test' },
  { id: 'default-2', name: '20 min current affairs' },
  { id: 'default-3', name: '1 puzzle set' },
]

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

/** Creates the profile and default habits together, only if there is no profile yet. */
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
      createdAt: serverTimestamp(),
    })
    for (const { id, name } of DEFAULT_HABITS) {
      tx.set(doc(collection(ref, 'habits'), id), {
        name,
        archived: false,
        bestStreak: 0,
        createdAt: serverTimestamp(),
      })
    }
  })
}

export function saveExamDetails(uid: string, details: ExamDetails): Promise<void> {
  return updateDoc(profileRef(uid), { ...details })
}
