import { describe, expect, it } from 'vitest'
import {
  IDLE,
  advanceTimer,
  finishEarly,
  formatClock,
  formatMinutes,
  parseTimer,
  pauseTimer,
  remainingMs,
  resumeTimer,
  startTimer,
} from './timer'

const MIN = 60_000
const T0 = Date.parse('2026-03-10T10:00:00+05:30')
const start = (breakMinutes = 5) =>
  startTimer({ subject: 'Quant', focusMinutes: 25, breakMinutes, task: null }, 's1', T0)

describe('focus timer', () => {
  it('derives remaining time from the clock', () => {
    expect(remainingMs(start(), T0 + 10 * MIN)).toBe(15 * MIN)
    expect(remainingMs(start(), T0 + 99 * MIN)).toBe(0)
  })

  it('does not lose time while paused', () => {
    const paused = pauseTimer(start(), T0 + 10 * MIN)
    expect(remainingMs(paused, T0 + 60 * MIN)).toBe(15 * MIN)
    expect(advanceTimer(paused, T0 + 60 * MIN).completed).toBeNull()
    const resumed = resumeTimer(paused, T0 + 60 * MIN)
    expect(remainingMs(resumed, T0 + 61 * MIN)).toBe(14 * MIN)
  })

  it('keeps only the minutes studied when a task is marked done early', () => {
    const paused = pauseTimer(start(), T0 + 10.9 * MIN)
    expect(finishEarly(paused, T0 + 60 * MIN)).toEqual({
      id: 's1', subject: 'Quant', minutes: 10, startedAt: T0, endedAt: T0 + 60 * MIN, task: null,
    })
    expect(finishEarly(start(), T0 + 99 * MIN)?.minutes).toBe(25)
    expect(finishEarly(start(), T0 + 0.9 * MIN)).toBeNull()
    expect(finishEarly(IDLE, T0)).toBeNull()
    expect(finishEarly(advanceTimer(start(), T0 + 26 * MIN).state, T0 + 28 * MIN)).toBeNull()
  })

  it('completes the focus phase once, then runs the break', () => {
    const first = advanceTimer(start(), T0 + 25 * MIN)
    expect(first.completed).toEqual({
      id: 's1',
      subject: 'Quant',
      minutes: 25,
      startedAt: T0,
      endedAt: T0 + 25 * MIN,
      task: null,
    })
    expect(first.finished).toBe('focus')
    expect(first.state).toMatchObject({ phase: 'break', endsAt: T0 + 30 * MIN })

    expect(advanceTimer(first.state, T0 + 26 * MIN).completed).toBeNull()
    const end = advanceTimer(first.state, T0 + 30 * MIN)
    expect(end).toEqual({ state: IDLE, completed: null, finished: 'break' })
  })

  it('records the true end time when reopened hours later', () => {
    const result = advanceTimer(start(), T0 + 300 * MIN)
    expect(result.completed?.endedAt).toBe(T0 + 25 * MIN)
    expect(result.state).toEqual(IDLE)
  })

  it('goes idle straight away when there is no break', () => {
    expect(advanceTimer(start(0), T0 + 25 * MIN).state).toEqual(IDLE)
  })

  it('survives a refresh', () => {
    expect(parseTimer(JSON.stringify(start()))).toEqual(start())
    const paused = pauseTimer(start(), T0 + MIN)
    expect(parseTimer(JSON.stringify(paused))).toEqual(paused)
  })

  it('keeps the timetable task through pause, refresh and finish', () => {
    const task = { id: 't1', text: 'DI sets', date: '2026-03-10', goalId: 'g1' }
    const settings = { subject: 'Quant' as const, focusMinutes: 25, breakMinutes: 0, task }
    const paused = pauseTimer(startTimer(settings, 's1', T0), T0 + MIN)
    const resumed = resumeTimer(parseTimer(JSON.stringify(paused)), T0 + 2 * MIN)
    expect(advanceTimer(resumed, T0 + 25 * MIN).completed).toBeNull()
    expect(advanceTimer(resumed, T0 + 26 * MIN).completed?.task).toEqual(task)
  })

  it('reads a timer saved before timetables existed', () => {
    const { task: _task, ...old } = start() as unknown as Record<string, unknown>
    expect(parseTimer(JSON.stringify(old))).toEqual(start())
  })

  it('ignores damaged saved data', () => {
    for (const bad of [null, '', '{', 'null', '{"status":"running"}', '{"status":"idle"}']) {
      expect(parseTimer(bad)).toEqual(IDLE)
    }
  })

  it('formats time', () => {
    expect(formatClock(25 * MIN)).toBe('25:00')
    expect(formatClock(59_001)).toBe('01:00')
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(180 * MIN)).toBe('180:00')
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(150)).toBe('2 h 30 min')
  })
})
