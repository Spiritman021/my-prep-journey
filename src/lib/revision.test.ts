import { describe, expect, it } from 'vitest'
import type { DayDoc, PlanTask } from '../types'
import { isRevision, planRevisions, revisionDays } from './revision'

const task = (id: string, text = 'Fractions', minutes = 40): PlanTask => ({
  id, text, subject: 'Quant', minutes, time: '06:00',
})
const day = (...plan: PlanTask[]): DayDoc => ({ plan, doneTaskIds: [] })

describe('revisions', () => {
  it('plans short revisions 1, 7 and 21 days later', () => {
    const { add, full } = planRevisions(task('a'), '2026-12-24', new Map())
    expect(add.map((r) => r.day)).toEqual(['2026-12-25', '2026-12-31', '2027-01-14'])
    expect(add[0]?.task).toEqual({ id: 'a-r1', text: 'Revise: Fractions', subject: 'Quant', minutes: 15, time: '' })
    expect(full).toEqual([])
  })

  it('never makes one longer than the task or the text limit', () => {
    const [first] = planRevisions(task('a', 'x'.repeat(200), 10), '2026-12-24', new Map()).add
    expect(first?.task.minutes).toBe(10)
    expect(first?.task.text).toHaveLength(200)
  })

  it('reports days that are full', () => {
    const packed = day(...Array.from({ length: 12 }, (_, i) => task(`t${i}`)))
    const plan = planRevisions(task('a'), '2026-12-24', new Map([['2026-12-31', packed]]))
    expect(plan.full).toEqual(['2026-12-31'])
    expect(plan.add).toHaveLength(2)
  })

  it('finds planned revisions, even after they were moved', () => {
    const days = new Map([['2026-12-28', day(task('a-r7'))], ['2026-12-25', day(task('a-r1'), task('b-r1'))]])
    expect(revisionDays('a', days)).toEqual(['2026-12-25', '2026-12-28'])
    expect(revisionDays('c', days)).toEqual([])
    expect(isRevision('a-r21')).toBe(true)
    expect(isRevision('a-r2')).toBe(false)
  })
})
