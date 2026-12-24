import { describe, expect, it } from 'vitest'
import type { DayDoc, PlanTask, RepeatingTask } from '../types'
import { dueRepeats, upcomingCopies } from './repeats'

const TODAY = '2026-12-24'
const LAST = '2027-01-20'
const task = (id: string): PlanTask => ({ id, text: 'News', subject: 'Current Affairs', minutes: 30, time: '' })
const repeat = (id: string, filledTo: string): RepeatingTask => ({ ...task(id), filledTo })
const day = (count: number): DayDoc => ({
  plan: Array.from({ length: count }, (_, i) => task(`t${i}`)),
  doneTaskIds: [],
})

describe('repeating tasks', () => {
  it('fills every day that can be planned', () => {
    const due = dueRepeats([repeat('a', '2026-12-23')], new Map(), TODAY)
    expect([...due.keys()]).toHaveLength(28)
    expect(due.get(LAST)).toEqual([task('a-20270120')])
  })

  it('adds only new days, and never past ones', () => {
    expect([...dueRepeats([repeat('a', '2027-01-18')], new Map(), TODAY).keys()]).toEqual(['2027-01-19', LAST])
    expect([...dueRepeats([repeat('a', '2026-11-01')], new Map(), TODAY).keys()][0]).toBe(TODAY)
    expect(dueRepeats([repeat('a', LAST)], new Map(), TODAY).size).toBe(0)
  })

  it('skips full days, counting other repeating tasks too', () => {
    const two = [repeat('a', '2027-01-18'), repeat('b', '2027-01-18')]
    const due = dueRepeats(two, new Map([['2027-01-19', day(12)], [LAST, day(11)]]), TODAY)
    expect([...due]).toEqual([[LAST, [task('a-20270120')]]])
  })

  it('finds copies after today that are not done, but not their revisions', () => {
    const days = new Map<string, DayDoc>([
      [TODAY, { plan: [task('a-20261224')], doneTaskIds: [] }],
      ['2026-12-25', { plan: [task('a-20261225'), task('a-20261224-r1'), task('b-20261225')], doneTaskIds: [] }],
      ['2026-12-26', { plan: [task('a-20261226')], doneTaskIds: ['a-20261226'] }],
    ])
    expect(upcomingCopies('a', days, TODAY)).toEqual([{ day: '2026-12-25', taskId: 'a-20261225' }])
  })
})
