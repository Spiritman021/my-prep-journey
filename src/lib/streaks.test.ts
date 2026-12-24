import { describe, expect, it } from 'vitest'
import { lastDays } from './dates'
import { countedDays, currentStreak, longestStreak, needsOlderDays } from './streaks'

const TODAY = '2026-03-10'

describe('currentStreak', () => {
  it('is zero with no history', () => {
    expect(currentStreak(new Set(), TODAY)).toBe(0)
  })

  it('does not break while today is not at 60% yet', () => {
    expect(currentStreak(new Set(['2026-03-08', '2026-03-09']), TODAY)).toBe(2)
  })

  it('grows when today reaches 60%', () => {
    expect(currentStreak(new Set(['2026-03-08', '2026-03-09', TODAY]), TODAY)).toBe(3)
  })

  it('breaks once the missed day is over', () => {
    const done = new Set(['2026-03-08', '2026-03-09'])
    expect(currentStreak(done, '2026-03-10')).toBe(2)
    expect(currentStreak(done, '2026-03-11')).toBe(0)
  })

  it('restarts at one after a gap', () => {
    expect(currentStreak(new Set(['2026-03-07', '2026-03-08', TODAY]), TODAY)).toBe(1)
  })

  it('counts across a year boundary', () => {
    expect(currentStreak(new Set(lastDays('2027-01-02', 5)), '2027-01-02')).toBe(5)
  })
})

describe('longestStreak', () => {
  it('finds the longest run in any order', () => {
    expect(longestStreak(new Set())).toBe(0)
    expect(
      longestStreak(new Set(['2026-03-09', '2026-03-01', '2026-03-03', '2026-03-02'])),
    ).toBe(3)
  })
})

describe('countedDays', () => {
  it('keeps only days that reached 60%', () => {
    const plan = ['a', 'b', 'c'].map((id) => ({
      id,
      text: id,
      subject: 'Quant' as const,
      minutes: 25,
      time: '',
    }))
    const days = new Map([
      ['2026-03-07', { plan: [], doneTaskIds: [] }],
      ['2026-03-08', { plan, doneTaskIds: ['a'] }],
      ['2026-03-09', { plan, doneTaskIds: ['a', 'b'] }],
    ])
    expect(countedDays(days)).toEqual(new Set(['2026-03-09']))
  })

  it('a day without a timetable breaks the streak', () => {
    const plan = [{ id: 'a', text: 'a', subject: 'Quant' as const, minutes: 25, time: '' }]
    const done = { plan, doneTaskIds: ['a'] }
    const days = new Map([
      ['2026-03-07', done],
      ['2026-03-09', done],
    ])
    expect(currentStreak(countedDays(days), TODAY)).toBe(1)
  })
})

describe('needsOlderDays', () => {
  const window = lastDays(TODAY, 7)
  const from = window[0]!

  it('asks for more only when the streak fills the loaded window', () => {
    expect(needsOlderDays(new Set(window), TODAY, from)).toBe(true)
    expect(needsOlderDays(new Set(window.slice(0, 6)), TODAY, from)).toBe(true) // today not reached
    expect(needsOlderDays(new Set(window.slice(1)), TODAY, from)).toBe(false)
    expect(needsOlderDays(new Set([from]), TODAY, from)).toBe(false) // already broken
    expect(needsOlderDays(new Set(), TODAY, from)).toBe(false)
  })
})
