import { describe, expect, it } from 'vitest'
import type { DayDoc, PlanTask } from '../types'
import {
  MAX_PLAN_TASKS,
  carryOverCandidates,
  dayPage,
  dayProgress,
  isDoneOnAnotherDay,
  newTaskId,
  planTaskError,
  reorder,
  sortPlan,
  tasksToCarry,
} from './plan'

const task = (id: string, overrides: Partial<PlanTask> = {}): PlanTask => ({
  id,
  text: `Task ${id}`,
  subject: 'Quant',
  minutes: 25,
  time: '',
  ...overrides,
})
const day = (total: number, done: number): DayDoc => ({
  plan: Array.from({ length: total }, (_, i) => task(`t${i}`)),
  doneTaskIds: Array.from({ length: done }, (_, i) => `t${i}`),
})

describe('dayPage', () => {
  it('puts today first on page 0 and earlier days on negative pages', () => {
    const page = (key: string) => dayPage('2026-03-15', key)
    expect(['2026-03-15', '2026-03-28', '2026-03-29'].map(page)).toEqual([0, 0, 1])
    expect(['2026-03-14', '2026-03-01', '2026-02-28'].map(page)).toEqual([-1, -1, -2])
  })
})

describe('isDoneOnAnotherDay', () => {
  it('looks at every day except the given one', () => {
    const days = new Map([
      ['2026-03-14', day(2, 1)],
      ['2026-03-15', day(2, 2)],
    ])
    expect(isDoneOnAnotherDay(days, '2026-03-15', 't0')).toBe(true)
    expect(isDoneOnAnotherDay(days, '2026-03-14', 't1')).toBe(true)
    expect(isDoneOnAnotherDay(days, '2026-03-15', 't1')).toBe(false)
  })
})

describe('dayProgress', () => {
  it('counts a day at 60% or more', () => {
    expect(dayProgress(day(5, 3))).toMatchObject({ percent: 60, needed: 3, counts: true })
    expect(dayProgress(day(5, 2)).counts).toBe(false)
    expect(dayProgress(day(10, 6)).counts).toBe(true)
    expect(dayProgress(day(10, 5)).counts).toBe(false)
  })

  it('needs exactly the smallest number of tasks that reaches 60%', () => {
    for (let total = 1; total <= MAX_PLAN_TASKS; total++) {
      for (let done = 0; done <= total; done++) {
        expect(dayProgress(day(total, done)).counts).toBe(done * 100 >= total * 60)
      }
    }
  })

  it('never counts a day without a timetable', () => {
    expect(dayProgress(undefined).counts).toBe(false)
    expect(dayProgress(day(0, 0)).counts).toBe(false)
  })

  it('ignores finished ids that are no longer in the timetable', () => {
    expect(dayProgress({ plan: [task('a')], doneTaskIds: ['gone', 'old'] })).toMatchObject({
      done: 0,
      counts: false,
    })
  })
})

describe('sortPlan', () => {
  it('orders by start time, then by the order added', () => {
    const tasks = [task('3'), task('2', { time: '18:00' }), task('1'), task('4', { time: '06:30' })]
    expect(sortPlan(tasks).map((t) => t.id)).toEqual(['4', '2', '1', '3'])
  })

  it('keeps a hand-made order, with new tasks after it', () => {
    const tasks = [task('1', { time: '06:00' }), task('2'), task('3'), task('4', { time: '05:00' })]
    expect(sortPlan(tasks, ['3', '1', 'gone']).map((t) => t.id)).toEqual(['3', '1', '4', '2'])
  })

  it('moves a task up or down to the place of another', () => {
    const tasks = [task('a'), task('b'), task('c')]
    expect(reorder(tasks, 'a', 'c')).toEqual(['b', 'c', 'a'])
    expect(reorder(tasks, 'c', 'a')).toEqual(['c', 'a', 'b'])
    expect(reorder(tasks, 'a', 'a')).toEqual(['a', 'b', 'c'])
    expect(reorder(tasks, 'x', 'a')).toEqual(['a', 'b', 'c'])
  })

  it('makes ids that sort by when they were made', () => {
    expect(newTaskId(1_800_000_000_000) < newTaskId(1_800_000_000_001)).toBe(true)
    expect(newTaskId(1_800_000_000_000)).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
  })
})

describe('planTaskError', () => {
  it('accepts valid tasks and explains invalid ones', () => {
    expect(planTaskError(task('1'))).toBeNull()
    expect(planTaskError(task('1', { time: '23:59', minutes: 180 }))).toBeNull()
    for (const bad of [{ text: '  ' }, { minutes: 0 }, { minutes: 181 }, { minutes: 2.5 }, { time: '24:00' }]) {
      expect(planTaskError(task('1', bad))).not.toBeNull()
    }
  })
})

describe('carry-over', () => {
  const yesterday: DayDoc = { plan: [task('a'), task('b'), task('c')], doneTaskIds: ['b'] }

  it('offers only unfinished tasks that are not already planned today', () => {
    expect(carryOverCandidates(yesterday, []).map((t) => t.id)).toEqual(['a', 'c'])
    expect(carryOverCandidates(yesterday, [task('a')]).map((t) => t.id)).toEqual(['c'])
    expect(carryOverCandidates(yesterday, [task('z', { text: ' task  A ' })]).map((t) => t.id)).toEqual(['c'])
    expect(carryOverCandidates(undefined, [])).toEqual([])
  })

  it('never goes past the daily limit', () => {
    const almostFull = day(MAX_PLAN_TASKS - 1, 0).plan
    expect(tasksToCarry(yesterday, almostFull)).toHaveLength(1)
    expect(tasksToCarry(yesterday, day(MAX_PLAN_TASKS, 0).plan)).toEqual([])
  })

  it('adds nothing when repeated', () => {
    expect(tasksToCarry(yesterday, tasksToCarry(yesterday, []))).toEqual([])
  })

  it('can carry one chosen task', () => {
    expect(tasksToCarry(yesterday, [], 'c').map((t) => t.id)).toEqual(['c'])
  })
})
