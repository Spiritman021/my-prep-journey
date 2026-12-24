import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  examCountdown,
  isValidDateKey,
  lastDays,
  msUntilNextDay,
  toDateKey,
} from './dates'

const at = (iso: string) => Date.parse(iso)

describe('toDateKey', () => {
  it('uses the Indian date, not the UTC date', () => {
    expect(toDateKey(at('2026-03-10T18:29:59Z'))).toBe('2026-03-10') // 23:59:59 IST
    expect(toDateKey(at('2026-03-10T18:30:00Z'))).toBe('2026-03-11') // 00:00:00 IST
    expect(toDateKey(at('2026-03-10T00:00:00+05:30'))).toBe('2026-03-10')
  })

  it('matches the Asia/Kolkata time zone database across a year', () => {
    const kolkata = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })
    for (let ms = at('2026-01-01T00:00:00Z'); ms < at('2027-01-02T00:00:00Z'); ms += 5_400_000) {
      expect(toDateKey(ms)).toBe(kolkata.format(ms))
    }
  })
})

describe('date key arithmetic', () => {
  it('crosses month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3)
  })

  it('lists the last days oldest first, ending today', () => {
    expect(lastDays('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02'])
  })

  it('rejects malformed and impossible dates', () => {
    expect(isValidDateKey('2026-02-28')).toBe(true)
    for (const bad of ['', '2026-2-8', '2026-02-30', '2026-13-01', 'tomorrow']) {
      expect(isValidDateKey(bad)).toBe(false)
    }
  })
})

describe('msUntilNextDay', () => {
  it('counts to midnight in India', () => {
    expect(msUntilNextDay(at('2026-03-10T23:59:00+05:30'))).toBe(60_000)
    expect(msUntilNextDay(at('2026-03-10T00:00:00+05:30'))).toBe(86_400_000)
  })
})

describe('examCountdown', () => {
  it('handles upcoming, today and past', () => {
    expect(examCountdown('2026-03-12', '2026-03-10')).toEqual({ kind: 'upcoming', days: 2 })
    expect(examCountdown('2026-03-10', '2026-03-10')).toEqual({ kind: 'today' })
    expect(examCountdown('2026-03-09', '2026-03-10')).toEqual({ kind: 'past', days: 1 })
  })
})
