import { describe, expect, it } from 'vitest'
import type { DayDoc, PlanTask } from '../types'
import { completionsByLesson, isClassDone, lessonKey } from './classes'

const task = (id: string, text: string, subject: PlanTask['subject'] = 'Quant'): PlanTask => ({
  id,
  text,
  subject,
  minutes: 60,
  time: '',
})
const day = (plan: PlanTask[], doneTaskIds: string[]): DayDoc => ({ plan, doneTaskIds })
const keyOf = (title: string) => lessonKey({ title, subject: 'Quant' })

describe('completionsByLesson', () => {
  it('finds classes done on any day, and only those', () => {
    const found = completionsByLesson([
      ['2026-12-01', day([task('a', 'Class 1'), task('b', 'Class 2')], ['a'])],
      ['2026-12-02', day([task('c', 'class  3 ')], ['c', 'deleted-task'])],
      ['2026-12-03', day([task('d', 'Class 4', 'English'), task('e', 'Revise: Class 5')], ['d', 'e'])],
    ])
    expect(
      ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'].map((title) => found.has(keyOf(title))),
    ).toEqual([true, false, true, false, false])
  })

  it('keeps every time a class was finished', () => {
    const found = completionsByLesson([
      ['2026-12-01', day([task('a', 'Class 1')], ['a'])],
      ['2026-12-05', day([task('b', 'Class 1')], ['b'])],
    ])
    expect(found.get(keyOf('Class 1'))).toEqual([
      { day: '2026-12-01', taskId: 'a' },
      { day: '2026-12-05', taskId: 'b' },
    ])
  })
})

describe('isClassDone', () => {
  const finished = [{ day: '2026-12-01', taskId: 'a' }]
  it('counts a tick in the list or a finished task', () => {
    expect(isClassDone('Class 1', [], undefined)).toBe(false)
    expect(isClassDone('Class 1', finished, undefined)).toBe(true)
    expect(isClassDone('Class 1', [], { done: ['Class 1'], ignoredTaskIds: [] })).toBe(true)
  })

  it('stays undone until the class is finished or ticked again', () => {
    const undone = { done: [], ignoredTaskIds: ['a'] }
    expect(isClassDone('Class 1', finished, undone)).toBe(false)
    expect(isClassDone('Class 1', [...finished, { day: '2026-12-09', taskId: 'b' }], undone)).toBe(true)
    expect(isClassDone('Class 1', finished, { ...undone, done: ['Class 1'] })).toBe(true)
  })
})
