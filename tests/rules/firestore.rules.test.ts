import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  FieldPath,
  Timestamp,
  arrayRemove,
  arrayUnion,
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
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
const habit = () => ({ name: '1 mock test', archived: false, bestStreak: 0 })
const goal = (overrides = {}) => ({
  text: 'Finish Quant basics',
  date: '2027-01-15',
  done: false,
  ...overrides,
})
const mistake = (overrides = {}) => ({
  question: '37.5% as a fraction',
  lesson: '3/8',
  subject: 'Quant',
  reason: 'Concept',
  date: DAY,
  done: false,
  ...overrides,
})
const topic = (overrides = {}) => ({ name: 'Percentage', subject: 'Quant', status: 'learning', ...overrides })
const section = (overrides = {}) => ({ correct: 20, wrong: 8, marks: 18, ...overrides })
const mock = (overrides = {}) => ({
  name: 'Prelims 1',
  date: DAY,
  outOf: 100,
  sections: { Quant: section(), English: section({ marks: 17.75 }) },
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
const round = (overrides = {}) => ({
  key: 'ops-0-3-q10',
  date: DAY,
  at: 1_773_118_500_000,
  ms: 26_120,
  total: 10,
  correct: 9,
  ...overrides,
})
const workout = (overrides = {}) => ({ ms: 90_000, total: 12, correct: 11, points: { add: 6, percentOf: 28 }, ...overrides })
const task = (overrides = {}) => ({ text: 'DI sets', subject: 'Quant', minutes: 25, time: '', ...overrides })
const planOf = (count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`t${i}`, task({ time: '06:30' })]))

/** One valid document of every kind, for the given user. */
const documentsOf = (uid: string) => [
  { path: `users/${uid}`, data: profile() },
  { path: `users/${uid}/days/${DAY}`, data: { plan: planOf(2), doneTaskIds: ['t0'] } },
  { path: `users/${uid}/goals/g1`, data: goal() },
  { path: `users/${uid}/habits/h1`, data: habit() },
  { path: `users/${uid}/mistakes/w1`, data: mistake() },
  { path: `users/${uid}/mocks/m1`, data: mock() },
  { path: `users/${uid}/repeats/r1`, data: { ...task(), filledTo: DAY } },
  { path: `users/${uid}/classes/saarthi-alpha-2026`, data: { done: ['Class 1: RBI'], ignoredTaskIds: ['t1'] } },
  { path: `users/${uid}/rounds/p1`, data: round() },
  { path: `users/${uid}/sessions/s1`, data: session() },
  { path: `users/${uid}/topics/quant_percentage`, data: topic() },
  { path: `users/${uid}/workouts/${DAY}`, data: workout() },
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
    await assertFails(setDoc(doc(asA, `users/${B}/days/2026-03-11`), { plan: {} }))
    await assertFails(setDoc(doc(asA, `users/${B}/habits/new`), habit()))
    await assertFails(setDoc(doc(asA, `users/${B}/sessions/new`), session()))
  })

  it('user A cannot list user B, or everyone', async () => {
    for (const name of ['classes', 'days', 'goals', 'habits', 'mistakes', 'mocks', 'repeats', 'rounds', 'sessions', 'topics', 'workouts']) {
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
  for (const { path, data } of documentsOf(A).filter((d) => !d.path.includes('/habits/'))) {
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
      getDocs(
        query(
          collection(asA, `users/${A}/sessions`),
          where('date', '>=', '2026-03-04'),
          where('date', '<=', DAY),
        ),
      ),
    )
  })
})

describe('mock test validation', () => {
  const ref = () => doc(asA, `users/${A}/mocks/m1`)

  it('accepts a test with every section, and changes to it', async () => {
    const sections = Object.fromEntries(
      ['Quant', 'Reasoning', 'English', 'Banking Awareness', 'Current Affairs'].map((s) => [s, section()]),
    )
    await assertSucceeds(setDoc(ref(), mock({ sections, outOf: 200 })))
    await assertSucceeds(setDoc(ref(), mock({ sections: { Quant: section({ marks: -2.5 }) } })))
  })

  it('rejects bad values and extra fields', async () => {
    for (const bad of [
      { name: '' },
      { name: 'x'.repeat(61) },
      { date: 'today' },
      { outOf: 0 },
      { outOf: '100' },
      { sections: {} },
      { sections: 'none' },
      { sections: { Cricket: section() } },
      { sections: { Quant: section({ correct: -1 }) } },
      { sections: { Quant: section({ wrong: 1.5 }) } },
      { sections: { Quant: section({ marks: '18' }) } },
      { sections: { Quant: section({ extra: 1 }) } },
      { sections: { Quant: { correct: 1, wrong: 1 } } },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref(), mock(bad)))
    }
  })
})

describe('mistake validation', () => {
  it('rejects bad values and extra fields', async () => {
    const ref = doc(asA, `users/${A}/mistakes/w1`)
    await assertSucceeds(setDoc(ref, mistake({ question: 'x'.repeat(500), lesson: '', done: true })))
    for (const bad of [
      { question: '' },
      { question: 'x'.repeat(501) },
      { lesson: 'x'.repeat(501) },
      { lesson: 5 },
      { subject: 'Cricket' },
      { reason: 'Luck' },
      { date: 'today' },
      { done: 'no' },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref, mistake(bad)))
    }
  })
})

describe('topic validation', () => {
  it('rejects bad values and extra fields', async () => {
    const ref = doc(asA, `users/${A}/topics/t1`)
    await assertSucceeds(setDoc(ref, topic({ status: 'revised' })))
    for (const bad of [
      { name: '' },
      { name: 'x'.repeat(81) },
      { subject: '' },
      { status: 'done' },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref, topic(bad)))
    }
  })
})

describe('practice validation', () => {
  it('accepts only sensible rounds, which then never change', async () => {
    const ref = doc(asA, `users/${A}/rounds/p1`)
    for (const bad of [
      { key: '' },
      { key: 'a b' },
      { key: 'x'.repeat(65) },
      { date: 'today' },
      { at: 0 },
      { at: 'now' },
      { ms: 0 },
      { ms: 1.5 },
      { ms: 86_400_001 },
      { total: 0, correct: 0 },
      { total: 501 },
      { correct: 11 },
      { correct: -1 },
      { extra: true },
    ]) {
      await assertFails(setDoc(ref, round(bad)))
    }
    const { at: _at, ...withoutAt } = round()
    await assertFails(setDoc(ref, withoutAt))
    await assertSucceeds(setDoc(ref, round()))
    await assertSucceeds(setDoc(ref, round()))
    await assertFails(setDoc(ref, round({ ms: 1 })))
    await assertSucceeds(
      getDocs(query(collection(asA, `users/${A}/rounds`), where('key', '==', 'ops-0-3-q10'))),
    )
  })

  it('accepts only sensible workouts, one for each day', async () => {
    const ref = doc(asA, `users/${A}/workouts/${DAY}`)
    for (const bad of [
      { points: {} },
      { points: [4] },
      { points: { add: 3 } },
      { points: { add: 29 } },
      { points: { add: '4' } },
      { points: { other: 4 } },
      { correct: 13 },
      { extra: true },
    ]) {
      await assertFails(setDoc(ref, workout(bad)))
    }
    await assertFails(setDoc(doc(asA, `users/${A}/workouts/today`), workout()))
    const ops = ['add', 'sub', 'mul', 'div', 'sqrt', 'cbrt', 'pow', 'toPercent', 'toFraction', 'percentOf']
    const points = Object.fromEntries(ops.map((op, i) => [op, 4 + i]))
    await assertSucceeds(setDoc(ref, workout({ points })))
    await assertSucceeds(setDoc(ref, workout({ correct: 12 })))
  })
})

describe('class mark validation', () => {
  it('accepts ticks and undos, and rejects anything else', async () => {
    const ref = doc(asA, `users/${A}/classes/saarthi-alpha-2026`)
    const names = (count: number, length = 10) =>
      Array.from({ length: count }, (_, i) => String(i).padEnd(length, 'x'))
    await assertSucceeds(setDoc(ref, { done: arrayUnion('NPA (₹), 1') }, { merge: true }))
    await assertSucceeds(
      setDoc(ref, { done: arrayRemove('NPA (₹), 1'), ignoredTaskIds: arrayUnion('t1') }, { merge: true }),
    )
    await assertSucceeds(setDoc(ref, { done: arrayRemove('x'), ignoredTaskIds: arrayUnion() }, { merge: true }))
    await assertSucceeds(setDoc(ref, { done: names(300, 200) }))
    await assertFails(setDoc(ref, { done: names(301) }))
    await assertFails(setDoc(ref, { done: names(10, 7000) }))
    await assertFails(setDoc(ref, { done: 'Class 1' }))
    await assertFails(setDoc(ref, { done: ['a', 'a'] }))
    await assertFails(setDoc(ref, { done: [], ignoredTaskIds: ['not an id'] }))
    await assertFails(setDoc(ref, { done: [], other: 1 }))
    await assertFails(setDoc(doc(asA, `users/${A}/classes/bad id`), { done: [] }))
  })
})

describe('shared class lists', () => {
  it('can be read by every signed-in user and changed by nobody', async () => {
    const path = 'courses/saarthi'
    const course = { name: 'Saarthi', subject: 'Banking Awareness', classes: ['Class 1'] }
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, path), course)
    })
    await assertSucceeds(getDoc(doc(asA, path)))
    await assertSucceeds(getDocs(collection(asA, 'courses')))
    await assertFails(getDocs(collection(asGuest, 'courses')))
    await assertFails(setDoc(doc(asA, path), course))
    await assertFails(setDoc(doc(asA, 'courses/new'), course))
    await assertFails(updateDoc(doc(asA, path), { name: 'x' }))
    await assertFails(deleteDoc(doc(asA, path)))
  })
})

describe('repeating task validation', () => {
  it('rejects bad values and extra fields', async () => {
    const ref = doc(asA, `users/${A}/repeats/r1`)
    for (const bad of [
      { text: '' },
      { subject: 'Cricket' },
      { minutes: 0 },
      { minutes: '30' },
      { time: '25:00' },
      { filledTo: 'soon' },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref, { ...task(), filledTo: DAY, ...bad }))
    }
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
      { bestStreak: -1 },
      { bestStreak: 'ten' },
      { role: 'admin' },
      { createdAt: Timestamp.fromMillis(0) },
    ]) {
      await assertFails(setDoc(ref(), profile(bad)))
    }
    await setDoc(ref(), profile())
    await assertFails(updateDoc(ref(), { createdAt: Timestamp.fromMillis(0) }))
    await assertSucceeds(updateDoc(ref(), { bestStreak: 5 }))
  })
})

describe('day validation', () => {
  const ref = (day = DAY) => doc(asA, `users/${A}/days/${day}`)

  it('accepts a full timetable of 12 and rejects a 13th task', async () => {
    const ids = Object.keys(planOf(12))
    await assertSucceeds(setDoc(ref(), { plan: planOf(12), doneTaskIds: ids, order: ids }))
    await assertSucceeds(setDoc(ref(), { plan: { t0: task({ text: 'Edited' }) } }, { merge: true }))
    await assertFails(setDoc(ref(), { plan: { extra: task() } }, { merge: true }))
    await assertFails(setDoc(ref('2026-03-11'), { plan: planOf(13) }))
  })

  it('accepts tasks for upcoming days and removing one', async () => {
    await assertSucceeds(setDoc(ref('2027-01-05'), { plan: planOf(2) }))
    await assertSucceeds(
      setDoc(ref('2027-01-05'), { plan: { t0: deleteField() } }, { merge: true }),
    )
  })

  it('rejects a malformed task in any position', async () => {
    const malformed = [
      { text: '' },
      { text: 'x'.repeat(201) },
      { subject: 'Cricket' },
      { minutes: 0 },
      { minutes: 181 },
      { minutes: 2.5 },
      { time: '25:00' },
      { time: null },
      { text: 5 },
      { text: ['list'] },
      { subject: 5 },
      { minutes: '25' },
      { extra: 1 },
    ]
    for (const bad of malformed) await assertFails(setDoc(ref(), { plan: { a: task(bad) } }))
    for (let position = 0; position < 12; position++) {
      const plan = { ...planOf(12), [`t${position}`]: task({ minutes: 999 }) }
      await assertFails(setDoc(ref(), { plan }))
    }
    const { time: _time, ...withoutTime } = task()
    await assertFails(setDoc(ref(), { plan: { a: withoutTime } }))
    await assertFails(setDoc(ref(), { plan: { a: 'not a task' } }))
    await assertFails(setDoc(ref(), { plan: [task()] }))
    await assertFails(setDoc(ref(), { plan: { 'bad id': task() } }))
  })

  it('accepts marking a task done together with its session', async () => {
    await setDoc(ref(), { plan: planOf(12) })
    const batch = writeBatch(asA)
    batch.set(doc(asA, `users/${A}/sessions/s1`), session())
    batch.set(ref(), { doneTaskIds: arrayUnion('t0') }, { merge: true })
    await assertSucceeds(batch.commit())
  })

  it('rejects bad done lists, extra fields and bad day ids', async () => {
    await assertFails(setDoc(ref(), { doneTaskIds: 't0' }))
    await assertFails(setDoc(ref(), { doneTaskIds: ['t0', 't0'] }))
    await assertFails(setDoc(ref(), { doneTaskIds: ['has space'] }))
    await assertFails(
      setDoc(ref(), { doneTaskIds: Array.from({ length: 51 }, (_, i) => `t${i}`) }),
    )
    await assertFails(setDoc(ref(), { order: ['t0', 't0'] }))
    await assertFails(
      setDoc(ref(), { order: Array.from({ length: 13 }, (_, i) => `t${i}`) }),
    )
    await assertFails(setDoc(ref(), { notes: 'hi' }))
    await assertFails(setDoc(ref('today'), { plan: {} }))
  })

  it('can add a timetable to a day saved by the first version, but not change its old fields', async () => {
    const old = { tasks: [{ id: '1', text: 'Old task', done: false }], completedHabitIds: ['h1'] }
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, `users/${A}/days/${DAY}`), old)
    })
    await assertSucceeds(setDoc(ref(), { plan: planOf(1) }, { merge: true }))
    await assertFails(setDoc(ref(), { tasks: [] }, { merge: true }))
  })
})

describe('habits from the first version', () => {
  it('can be read and deleted by their owner, but not written', async () => {
    const path = `users/${A}/habits/h1`
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, path), habit())
    })
    await assertSucceeds(getDoc(doc(asA, path)))
    await assertFails(updateDoc(doc(asA, path), { name: 'New' }))
    await assertSucceeds(deleteDoc(doc(asA, path)))
    await assertFails(setDoc(doc(asA, path), habit()))
  })
})

describe('mini goal validation', () => {
  const ref = () => doc(asA, `users/${A}/goals/g1`)

  it('allows ticking and editing', async () => {
    await setDoc(ref(), goal())
    await assertSucceeds(updateDoc(ref(), { done: true }))
    await assertSucceeds(
      updateDoc(ref(), { text: 'Finish DI', subject: 'Quant', date: '2027-02-01' }),
    )
    await assertSucceeds(updateDoc(ref(), { subject: '' }))
  })

  it('rejects bad values', async () => {
    for (const bad of [
      { text: '' },
      { text: 'x'.repeat(101) },
      { text: 5 },
      { date: '' },
      { date: '15/01/2027' },
      { done: 'yes' },
      { subject: 'Cricket' },
      { subject: 5 },
      { tasks: 'none' },
      { tasks: { t1: 'done' } },
      { tasks: { 'bad id': true } },
      { tasks: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`t${i}`, false])) },
      { extra: 1 },
    ]) {
      await assertFails(setDoc(ref(), goal(bad)))
    }
  })

  it('tracks up to 100 linked tasks', async () => {
    const tasks = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`t${i}`, i < 5]))
    await assertSucceeds(setDoc(ref(), goal({ tasks })))
    await assertSucceeds(updateDoc(ref(), new FieldPath('tasks', 't9'), true))
  })

  it('can be linked to a new task and moved between days in one step', async () => {
    await setDoc(ref(), goal())
    const day = (key: string) => doc(asA, `users/${A}/days/${key}`)
    await setDoc(day(DAY), { plan: planOf(11), doneTaskIds: ['t0'], order: ['t1', 't0'] })
    const add = writeBatch(asA)
    add.set(day(DAY), { plan: { new: task() } }, { merge: true })
    add.update(ref(), new FieldPath('tasks', 'new'), false)
    await assertSucceeds(add.commit())
    const move = writeBatch(asA)
    move.set(day(DAY), { plan: { new: deleteField() } }, { merge: true })
    move.set(day('2026-03-11'), { plan: { new: task() } }, { merge: true })
    await assertSucceeds(move.commit())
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
