import { deleteUser, type User } from 'firebase/auth'
import {
  clearIndexedDbPersistence,
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  query,
  terminate,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { clearUserStorage } from '../lib/storage'

const BATCH_SIZE = 400

async function deleteCollection(uid: string, name: string): Promise<void> {
  for (;;) {
    const snap = await getDocsFromServer(query(collection(db, 'users', uid, name), limit(BATCH_SIZE)))
    if (snap.empty) return
    const batch = writeBatch(db)
    snap.docs.forEach((d) => batch.delete(d.ref))
    await batch.commit()
  }
}

/**
 * Deletes everything the user has, then the sign-in account itself. Call right after
 * re-authenticating: Firebase refuses to delete an account with an old sign-in.
 */
export async function deleteAccountAndData(user: User): Promise<void> {
  const { uid } = user
  // 'habits' is no longer used, but accounts from the first version may still have some.
  const collections = [
    'classes', 'days', 'goals', 'habits', 'mistakes', 'mocks', 'repeats', 'rounds', 'sessions', 'topics', 'workouts',
  ]
  await Promise.all(collections.map((name) => deleteCollection(uid, name)))
  await deleteDoc(doc(db, 'users', uid))
  await deleteUser(user)

  clearUserStorage(uid)
  try {
    await terminate(db)
    await clearIndexedDbPersistence(db)
  } catch {
    // Another open tab is still using the offline copy. The account is already gone.
  }
}
