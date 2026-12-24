import { describe, expect, it } from 'vitest'
import type { Goal } from '../types'
import { dueLabel, goalError, sortGoals } from './goals'

const TODAY = '2026-12-24'
const goal = (id: string, date: string, done = false): Goal => ({ id, text: id, date, done })

describe('mini goals', () => {
  it('puts unfinished goals first, nearest date first', () => {
    const goals = [
      goal('late', '2027-02-01'),
      goal('done', '2026-12-01', true),
      goal('soon', '2027-01-05'),
      goal('overdue', '2026-12-20'),
    ]
    expect(sortGoals(goals).map((g) => g.id)).toEqual(['overdue', 'soon', 'late', 'done'])
  })

  it('describes when a goal is due', () => {
    expect(dueLabel('2027-01-05', TODAY)).toBe('12 days left')
    expect(dueLabel('2026-12-25', TODAY)).toBe('1 day left')
    expect(dueLabel(TODAY, TODAY)).toBe('Due today')
    expect(dueLabel('2026-12-23', TODAY)).toBe('1 day overdue')
  })

  it('checks the name and date', () => {
    expect(goalError({ text: 'Finish DI', date: TODAY }, TODAY)).toBeNull()
    expect(goalError({ text: '  ', date: TODAY }, TODAY)).not.toBeNull()
    expect(goalError({ text: 'x', date: '' }, TODAY)).not.toBeNull()
    expect(goalError({ text: 'x', date: '2026-12-23' }, TODAY)).not.toBeNull()
    expect(goalError({ text: 'x', date: '2026-12-23' }, TODAY, '2026-12-23')).toBeNull()
  })
})
