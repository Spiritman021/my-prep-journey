import { describe, expect, it } from 'vitest'
import { lastDays } from './dates'
import { currentStreak, doneDatesFor, longestStreak, needsOlderDays } from './streaks'

const TODAY = '2026-03-10'

describe('currentStreak', () => {
  it('is zero with no history', () => {
    expect(currentStreak(new Set(), TODAY)).toBe(0)
  })

  it('does not break while today is still unticked', () => {
    expect(currentStreak(new Set(['2026-03-08', '2026-03-09']), TODAY)).toBe(2)
  })

  it('grows when today is ticked', () => {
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

describe('doneDatesFor', () => {
  it('picks only the days for that habit', () => {
    const days = new Map([
      ['2026-03-09', ['a', 'b']],
      ['2026-03-10', ['b']],
    ])
    expect(doneDatesFor('a', days)).toEqual(new Set(['2026-03-09']))
  })
})

describe('needsOlderDays', () => {
  const window = lastDays(TODAY, 7)
  const from = window[0]!

  it('asks for more only when the streak fills the loaded window', () => {
    expect(needsOlderDays(new Set(window), TODAY, from)).toBe(true)
    expect(needsOlderDays(new Set(window.slice(0, 6)), TODAY, from)).toBe(true) // today unticked
    expect(needsOlderDays(new Set(window.slice(1)), TODAY, from)).toBe(false)
    expect(needsOlderDays(new Set([from]), TODAY, from)).toBe(false) // already broken
    expect(needsOlderDays(new Set(), TODAY, from)).toBe(false)
  })
})
