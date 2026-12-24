import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Query,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { Round } from '../lib/practice'

/** Collections under a user whose documents are always read and written whole. */
export type ItemKind = 'mocks' | 'mistakes' | 'topics' | 'repeats' | 'rounds' | 'workouts'

const itemsRef = (uid: string, kind: ItemKind) => collection(db, 'users', uid, kind)

export function watchItems<T extends { id: string }>(
  uid: string,
  kind: ItemKind,
  onData: (items: T[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return watchQuery(itemsRef(uid, kind), onData, onError)
}

/** Only the practice rounds of one exercise, because there can be thousands in all. */
export function watchRounds(
  uid: string,
  key: string,
  onData: (rounds: Round[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return watchQuery(query(itemsRef(uid, 'rounds'), where('key', '==', key)), onData, onError)
}

function watchQuery<T extends { id: string }>(
  source: Query,
  onData: (items: T[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    source,
    (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T)),
    onError,
  )
}

export function saveItem<T extends { id: string }>(uid: string, kind: ItemKind, item: T): Promise<void> {
  const { id, ...data } = item
  return setDoc(doc(itemsRef(uid, kind), id), data)
}

export function deleteItem(uid: string, kind: ItemKind, id: string): Promise<void> {
  return deleteDoc(doc(itemsRef(uid, kind), id))
}
