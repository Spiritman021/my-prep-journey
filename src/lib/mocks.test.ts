import { describe, expect, it } from 'vitest'
import type { MockTest } from '../types'
import { accuracy, mockError, scorePercent, sectionAccuracy, sortMocks, totalMarks, usualMarks } from './mocks'

const TODAY = '2026-03-10'
const mock = (id: string, changes: Partial<MockTest> = {}): MockTest => ({
  id,
  name: 'Mock',
  date: TODAY,
  outOf: 100,
  sections: { Quant: { correct: 20, wrong: 8, marks: 18 }, English: { correct: 15, wrong: 5, marks: 13.75 } },
  ...changes,
})

describe('mock tests', () => {
  it('works out marks, score and accuracy with negative marking', () => {
    expect(usualMarks(20, 8)).toBe(18)
    expect(totalMarks(mock('a'))).toBe(31.75)
    expect(scorePercent(mock('a'))).toBe(32)
    expect(accuracy([{ correct: 3, wrong: 1, marks: 0 }])).toBe(75)
    expect(accuracy([{ correct: 0, wrong: 0, marks: 0 }])).toBeNull()
  })

  it('sorts newest first', () => {
    expect(sortMocks([mock('a', { date: '2026-01-01' }), mock('b')]).map((m) => m.id)).toEqual(['b', 'a'])
  })

  it('finds the least accurate section, using only recent tests', () => {
    expect(sectionAccuracy([mock('a')])).toEqual([
      { subject: 'Quant', percent: 71 },
      { subject: 'English', percent: 75 },
    ])
    const good = mock('g', { sections: { Quant: { correct: 10, wrong: 0, marks: 10 } } })
    expect(sectionAccuracy([good, good, good, good, good, mock('old')])).toEqual([
      { subject: 'Quant', percent: 100 },
    ])
    expect(sectionAccuracy([])).toEqual([])
  })

  it('checks what was entered', () => {
    expect(mockError(mock('a'), TODAY)).toBeNull()
    for (const bad of [
      { name: '' },
      { date: '2026-03-11' },
      { date: '' },
      { outOf: 0 },
      { outOf: 30 },
      { sections: {} },
      { sections: { Quant: { correct: 1.5, wrong: 0, marks: 1 } } },
      { sections: { Quant: { correct: -1, wrong: 0, marks: 1 } } },
      { sections: { Quant: { correct: 1, wrong: 0, marks: NaN } } },
    ]) {
      expect(mockError(mock('a', bad), TODAY)).not.toBeNull()
    }
  })
})
