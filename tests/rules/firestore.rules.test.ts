import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Timestamp,
  arrayUnion,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const A = 'userA'
const B = 'userB'
const DAY = '2026-03-10'

let env: RulesTestEnvironment
let asA: Firestore
let asGuest: Firestore

const profile = (overrides = {}) => ({
  displayName: 'Asha',
  email: 'asha@example.com',
  photoURL: '',
  examName: '',
  examDate: '',
  dailyGoalMinutes: 240,
  createdAt: serverTimestamp(),
  ...overrides,
})
const habit = (overrides = {}) => ({
  name: '1 mock test',
  archived: false,
  bestStreak: 0,
  createdAt: serverTimestamp(),
  ...overrides,
})
const session = (overrides = {}) => ({
  subject: 'Quant',
  minutes: 25,
  date: DAY,
  startedAt: Timestamp.fromMillis(1_773_117_000_000),
  endedAt: Timestamp.fromMillis(1_773_118_500_000),
  ...overrides,
})
const task = (id: string, overrides = {}) => ({ id, text: `Task ${id}`, done: false, ...overrides })

/** One valid document of every kind, for the given user. */
const documentsOf = (uid: string) => [
  { path: `users/${uid}`, data: profile() },
  { path: `users/${uid}/days/${DAY}`, data: { tasks: [task('1')], completedHabitIds: ['h1'] } },
  { path: `users/${uid}/habits/h1`, data: habit() },
  { path: `users/${uid}/sessions/s1`, data: session() },
]

beforeAll(async () => {
  setLogLevel('error')
  env = await initializeTestEnvironment({
    projectId: 'demo-my-prep-journey',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
  asA = env.authenticatedContext(A).firestore() as unknown as Firestore
  asGuest = env.unauthenticatedContext().firestore() as unknown as Firestore
})

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    for (const { path, data } of documentsOf(B)) await setDoc(doc(db, path), data)
  })
})

afterAll(() => env.cleanup())

describe('isolation between users', () => {
  for (const { path, data } of documentsOf(B)) {
    it(`user A cannot read, create, change or delete ${path}`, async () => {
      await assertFails(getDoc(doc(asA, path)))
      await assertFails(setDoc(doc(asA, path), data))
      await assertFails(updateDoc(doc(asA, path), { hacked: true }))
      await assertFails(deleteDoc(doc(asA, path)))
    })

    it(`a signed-out visitor cannot read or write ${path}`, async () => {
      await assertFails(getDoc(doc(asGuest, path)))
      await assertFails(setDoc(doc(asGuest, path), data))
      await assertFails(deleteDoc(doc(asGuest, path)))
    })
  }

  it('user A cannot create new documents under user B', async () => {
    await assertFails(setDoc(doc(asA, `users/${B}/days/2026-03-11`), { tasks: [] }))
    await assertFails(setDoc(doc(asA, `users/${B}/habits/new`), habit()))
    await assertFails(setDoc(doc(asA, `users/${B}/sessions/new`), session()))
  })

  it('user A cannot list user B, or everyone', async () => {
    for (const name of ['days', 'habits', 'sessions']) {
      await assertFails(getDocs(collection(asA, `users/${B}/${name}`)))
      await assertFails(getDocs(collectionGroup(asA, name)))
    }
    await assertFails(getDocs(collection(asA, 'users')))
  })

  it('everything outside users/{uid} is denied', async () => {
    await assertFails(getDoc(doc(asA, 'admin/settings')))
    await assertFails(setDoc(doc(asA, 'admin/settings'), { x: 1 }))
    await assertFails(setDoc(doc(asA, `users/${A}/other/x`), { x: 1 }))
  })
})

describe('owner access', () => {
  for (const { path, data } of documentsOf(A)) {
    it(`user A can write, read and delete ${path}`, async () => {
      await assertSucceeds(setDoc(doc(asA, path), data))
      await assertSucceeds(getDoc(doc(asA, path)))
      await assertSucceeds(deleteDoc(doc(asA, path)))
    })
  }

  it('user A can run the queries the app uses', async () => {
    await assertSucceeds(getDocs(collection(asA, `users/${A}/days`)))
    await assertSucceeds(
      getDocs(query(collection(asA, `users/${A}/sessions`), where('date', '==', DAY))),
    )
    await assertSucceeds(
      getDocs(query(collection(asA, `users/${A}/habits`), where('archived', '==', false))),
    )
  })
})

describe('profile validation', () => {
  const ref = () => doc(asA, `users/${A}`)

  it('accepts onboarding details', async () => {
    await setDoc(ref(), profile())
    await assertSucceeds(
      updateDoc(ref(), { examName: 'IBPS PO', examDate: '2026-10-03', dailyGoalMinutes: 360 }),
    )
  })

  it('rejects bad values, extra fields and a forged createdAt', async () => {
    for (const bad of [
      { examName: 'x'.repeat(61), examDate: DAY },
      { examName: 'IBPS PO', examDate: '10/03/2026' },
      { examName: 'IBPS PO', examDate: '2026-13-01' },
      { examName: 'IBPS PO', examDate: '' },
      { dailyGoalMinutes: 0 },
      { dailyGoalMinutes: 961 },
      { dailyGoalMinutes: '240' },
      { displayName: 5 },
      { role: 'admin' },
      { createdAt: Timestamp.fromMillis(0) },
    ]) {
      await assertFails(setDoc(ref(), profile(bad)))
    }
    await setDoc(ref(), profile())
    await assertFails(updateDoc(ref(), { createdAt: Timestamp.fromMillis(0) }))
  })
})

describe('day validation', () => {
  const ref = (day = DAY) => doc(asA, `users/${A}/days/${day}`)

  it('accepts up to three tasks and rejects a fourth', async () => {
    await assertSucceeds(setDoc(ref(), { tasks: [task('1'), task('2'), task('3')] }))
    await assertFails(setDoc(ref(), { tasks: [task('1'), task('2'), task('3'), task('4')] }))
    await assertFails(updateDoc(ref(), { tasks: arrayUnion(task('4')) }))
  })

  it('rejects a malformed task in any position', async () => {
    const malformed = [
      task('x', { text: '' }),
      task('x', { text: 'x'.repeat(201) }),
      task('x', { text: 5 }),
      task('x', { done: 'yes' }),
      task('x', { extra: 1 }),
      { id: 'x', text: 'no done flag' },
      'not a map',
    ]
    for (const bad of malformed) {
      await assertFails(setDoc(ref(), { tasks: [bad] }))
      await assertFails(setDoc(ref(), { tasks: [task('1'), bad] }))
      await assertFails(setDoc(ref(), { tasks: [task('1'), task('2'), bad] }))
    }
  })

  it('rejects duplicate task ids', async () => {
    await assertFails(setDoc(ref(), { tasks: [task('1'), task('1')] }))
    await assertFails(setDoc(ref(), { tasks: [task('1'), task('2'), task('1')] }))
  })

  it('accepts a habit tick on a day with no tasks', async () => {
    await assertSucceeds(
      setDoc(ref(), { completedHabitIds: arrayUnion('h1') }, { merge: true }),
    )
  })

  it('rejects bad habit lists, extra fields and bad day ids', async () => {
    await assertFails(setDoc(ref(), { completedHabitIds: 'h1' }))
    await assertFails(setDoc(ref(), { completedHabitIds: ['h1', 'h1'] }))
    await assertFails(setDoc(ref(), { completedHabitIds: ['has space'] }))
    await assertFails(
      setDoc(ref(), { completedHabitIds: Array.from({ length: 51 }, (_, i) => `h${i}`) }),
    )
    await assertFails(setDoc(ref(), { notes: 'hi' }))
    await assertFails(setDoc(ref('today'), { tasks: [] }))
  })
})

describe('habit validation', () => {
  const ref = () => doc(asA, `users/${A}/habits/h1`)

  it('allows rename, archive and best streak updates', async () => {
    await setDoc(ref(), habit())
    await assertSucceeds(updateDoc(ref(), { name: '2 mock tests' }))
    await assertSucceeds(updateDoc(ref(), { bestStreak: 4 }))
    await assertSucceeds(updateDoc(ref(), { archived: true }))
  })

  it('rejects bad values', async () => {
    for (const bad of [
      { name: '' },
      { name: 'x'.repeat(61) },
      { archived: 'no' },
      { bestStreak: -1 },
      { bestStreak: 1.5 },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref(), habit(bad)))
    }
  })
})

describe('session validation', () => {
  const ref = () => doc(asA, `users/${A}/sessions/s1`)

  it('accepts the same session again but never a changed one', async () => {
    await assertSucceeds(setDoc(ref(), session()))
    await assertSucceeds(setDoc(ref(), session()))
    await assertFails(updateDoc(ref(), { minutes: 180 }))
  })

  it('rejects bad values', async () => {
    for (const bad of [
      { subject: 'Cricket' },
      { minutes: 0 },
      { minutes: 181 },
      { minutes: 25.5 },
      { date: 'today' },
      { startedAt: 'now' },
      { endedAt: Timestamp.fromMillis(0) },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref(), session(bad)))
    }
  })
})

describe('first sign-in', () => {
  it('can create the profile and default habits in one batch', async () => {
    const batch = writeBatch(asA)
    batch.set(doc(asA, `users/${A}`), profile())
    for (const id of ['h1', 'h2', 'h3']) batch.set(doc(asA, `users/${A}/habits/${id}`), habit())
    await assertSucceeds(batch.commit())
  })
})
