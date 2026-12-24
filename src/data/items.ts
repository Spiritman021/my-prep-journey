import { collection, deleteDoc, doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase'

/** Collections under a user whose documents are always read and written whole. */
export type ItemKind = 'mocks' | 'mistakes' | 'topics' | 'repeats'

const itemsRef = (uid: string, kind: ItemKind) => collection(db, 'users', uid, kind)

export function watchItems<T extends { id: string }>(
  uid: string,
  kind: ItemKind,
  onData: (items: T[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    itemsRef(uid, kind),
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
