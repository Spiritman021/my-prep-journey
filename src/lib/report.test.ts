import { describe, expect, it } from 'vitest'
import { weeklyReport } from './report'

describe('weekly report', () => {
  it('adds up each subject, most studied first, and names the ones missed', () => {
    const report = weeklyReport([
      { subject: 'English', minutes: 40 },
      { subject: 'Quant', minutes: 50 },
      { subject: 'Quant', minutes: 25 },
    ])
    expect(report.total).toBe(115)
    expect(report.subjects.slice(0, 2)).toEqual([
      { subject: 'Quant', minutes: 75 },
      { subject: 'English', minutes: 40 },
    ])
    expect(report.missed).toEqual(['Reasoning', 'Banking Awareness', 'Current Affairs'])
  })

  it('handles a week without study', () => {
    expect(weeklyReport([]).total).toBe(0)
    expect(weeklyReport([]).missed).toHaveLength(5)
  })
})
