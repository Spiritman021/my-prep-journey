import { describe, expect, it } from 'vitest'
import type { DayDoc, PlanTask } from '../types'
import { doneLessonKeys, lessonKey } from './classes'

const task = (id: string, text: string, subject: PlanTask['subject'] = 'Quant'): PlanTask => ({
  id,
  text,
  subject,
  minutes: 60,
  time: '',
})
const day = (plan: PlanTask[], doneTaskIds: string[]): DayDoc => ({ plan, doneTaskIds })

describe('doneLessonKeys', () => {
  it('finds classes done on any day, and only those', () => {
    const done = doneLessonKeys([
      day([task('a', 'Class 1'), task('b', 'Class 2')], ['a']),
      day([task('c', 'class  3 ')], ['c', 'deleted-task']),
      day([task('d', 'Class 4', 'English'), task('e', 'Revise: Class 5')], ['d', 'e']),
    ])
    const isDone = (title: string) => done.has(lessonKey({ title, subject: 'Quant' }))
    expect(['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'].map(isDone)).toEqual([
      true, false, true, false, false,
    ])
  })

  it('counts a class planned twice when either one is done', () => {
    const done = doneLessonKeys([day([task('a', 'Class 1')], []), day([task('b', 'Class 1')], ['b'])])
    expect(done.has(lessonKey({ title: 'Class 1', subject: 'Quant' }))).toBe(true)
  })
})
