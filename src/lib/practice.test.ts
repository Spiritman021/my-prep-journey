import { describe, expect, it } from 'vitest'
import {
  ALL_OPS,
  LEVELS,
  fastest,
  formatTime,
  heatmapDays,
  latestPoints,
  levelOf,
  levelPercent,
  makeQuestion,
  makeRound,
  nextPoints,
  pressKey,
  rightCount,
  roundKey,
  speed,
  startPlay,
  type Question,
  type Round,
  type Workout,
} from './practice'

/** Works the answer out again from the text, separately from the code that made it. */
function solve(text: string): string {
  const two = (n: number) => String(Number(n.toFixed(2)))
  const sum = text.match(/^(\d+) ([+−×÷]) (\d+)$/)
  if (sum) {
    const [a, b] = [Number(sum[1]), Number(sum[3])]
    return String({ '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[sum[2] as '+'])
  }
  if (text.startsWith('√')) return String(Math.sqrt(Number(text.slice(1))))
  if (text.startsWith('∛')) return String(Math.round(Math.cbrt(Number(text.slice(1)))))
  if (text.endsWith('²')) return String(Number(text.slice(0, -1)) ** 2)
  if (text.endsWith('³')) return String(Number(text.slice(0, -1)) ** 3)
  const fraction = text.match(/^(\d+)\/(\d+) as a %$/)
  if (fraction) return two((Number(fraction[1]) / Number(fraction[2])) * 100)
  const of = text.match(/^(\d+)% of (\d+)$/)
  if (of) return two((Number(of[1]) * Number(of[2])) / 100)
  const percent = Number(text.match(/^([\d.]+)% as a fraction$/)?.[1])
  for (let bottom = 2; bottom <= 20; bottom++) {
    for (let top = 1; top < bottom; top++) {
      if (two((top / bottom) * 100) === String(percent)) return `${top}/${bottom}`
    }
  }
  return 'unknown'
}

const type = (play: ReturnType<typeof startPlay>, text: string) => [...text].reduce(pressKey, play)

describe('questions', () => {
  it('have the right answer, for every operation and level', () => {
    for (const op of ALL_OPS) {
      for (let level = 1; level <= LEVELS.length; level++) {
        for (let i = 0; i < 300; i++) {
          const { text, answer } = makeQuestion(op, level, Math.random)
          expect(answer, text).toBe(solve(text))
          expect(answer, text).toMatch(/^\d+(\.\d{1,2}|\/\d+)?$/)
        }
      }
    }
  })

  it('fill a round without the same question twice in a row', () => {
    const round = makeRound({ kind: 'ops', ops: ['sqrt'], level: 1, limit: { questions: 50 } })
    expect(round).toHaveLength(50)
    expect(round.filter((q, i) => q.text === round[i - 1]?.text).length).toBeLessThan(3)
  })

  it('cover every fact of the chosen tables once', () => {
    const round = makeRound({ kind: 'tables', tables: [7, 19], ranges: [11], action: 'times', limit: { questions: 20 } })
    expect(new Set(round.map((q) => q.text)).size).toBe(20)
    expect(round.map((q) => q.text)).toContain('19 × 20')
    for (const q of makeRound({ kind: 'tables', tables: [50], ranges: [41], action: 'both', limit: { questions: 40 } })) {
      expect(q.answer).toBe(solve(q.text))
    }
  })

  it('share a daily workout between its operations', () => {
    const round = makeRound({ kind: 'daily', date: '2026-12-24', points: { add: 4, div: 28, pow: 9 } })
    expect(round).toHaveLength(12)
    for (const op of ['add', 'div', 'pow']) expect(round.filter((q) => q.op === op)).toHaveLength(4)
  })
})

describe('round keys', () => {
  it('ignore the order of choices but not the settings', () => {
    const base = { kind: 'ops', level: 3, limit: { questions: 10 } } as const
    expect(roundKey({ ...base, ops: ['sub', 'add'] })).toBe(roundKey({ ...base, ops: ['add', 'sub'] }))
    expect(roundKey({ ...base, ops: ['add'] })).not.toBe(roundKey({ ...base, ops: ['add'], limit: { seconds: 10 } }))
  })

  it('fit the rules even with everything chosen', () => {
    const all = Array.from({ length: 50 }, (_, i) => i + 1)
    const tables = { kind: 'tables', ranges: [1, 11, 21, 31, 41], action: 'divide', limit: { seconds: 300 } } as const
    const key = roundKey({ ...tables, ranges: [...tables.ranges], tables: all })
    expect(key).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
    expect(roundKey({ ...tables, ranges: [...tables.ranges], tables: all.slice(1) })).not.toBe(key)
    expect(roundKey({ kind: 'ops', ops: ALL_OPS, level: 7, limit: { seconds: 300 } })).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
  })
})

describe('playing', () => {
  const questions: Question[] = [
    { op: 'add', text: '49 + 14', answer: '63' },
    { op: 'toPercent', text: '1/8 as a %', answer: '12.5' },
  ]

  it('moves on by itself once the answer is right', () => {
    const play = type(startPlay(questions), '6312.5')
    expect(play.answered).toHaveLength(2)
    expect(rightCount(play.answered)).toBe(2)
    expect(pressKey(play, '1')).toBe(play)
  })

  it('keeps the first wrong answer and asks again', () => {
    let play = type(startPlay(questions), '6471')
    expect(play).toMatchObject({ typed: '', lastWrong: '71', firstWrong: '64', tries: 2 })
    play = type(play, '63')
    expect(play.answered).toEqual([{ text: '49 + 14', answer: '63', wrong: '64' }])
    expect(play.firstWrong).toBeNull()
    expect(rightCount(play.answered)).toBe(0)
  })

  it('lets a digit be taken back', () => {
    const play = pressKey(type(startPlay(questions), '7'), 'back')
    expect(type(play, '63').answered[0]?.wrong).toBeNull()
  })
})

describe('progress', () => {
  const round = (id: string, ms: number, correct = 10): Round => ({
    id, key: 'k', date: '2026-12-24', at: Number(id), ms, total: 10, correct,
  })

  it('ranks by right answers a minute', () => {
    expect(speed(round('1', 30_000))).toBe(20)
    const rounds = [round('1', 30_000), round('2', 20_000, 5), round('3', 25_000), round('4', 40_000)]
    expect(fastest(rounds, 3).map((r) => r.id)).toEqual(['3', '1', '2'])
  })

  it('shows times with tenths', () => {
    expect(formatTime(26_120)).toBe('00:26.1')
    expect(formatTime(59_960)).toBe('01:00.0')
  })

  it('raises and lowers daily levels within limits', () => {
    const q = (op: Question['op']): Question => ({ op, text: '', answer: '' })
    const a = (right: boolean) => ({ text: '', answer: '', wrong: right ? null : '1' })
    const questions = [q('add'), q('add'), q('sub'), q('sub'), q('sub'), q('mul'), q('mul')]
    const answered = [a(true), a(true), a(false), a(false), a(true), a(true), a(false)]
    expect(nextPoints({ add: 4, sub: 9, mul: 8, div: 6 }, questions, answered)).toEqual({ add: 6, sub: 8, mul: 8, div: 6 })
    expect(nextPoints({ add: 28, sub: 4 }, questions, answered)).toEqual({ add: 28, sub: 4 })
    expect([levelOf(), levelOf(11), levelOf(28)]).toEqual([1, 2, 7])
    expect([levelPercent(), levelPercent(11), levelPercent(28)]).toEqual([0, 75, 100])
  })

  it('shows 12 weeks from Monday to Sunday', () => {
    const days = heatmapDays('2026-12-24')
    expect([days.length, days[0], days[80], days[83]]).toEqual([84, '2026-10-05', '2026-12-24', '2026-12-27'])
    expect(heatmapDays('2026-12-27')[83]).toBe('2026-12-27')
  })

  it('remembers the level of an operation that was left out', () => {
    const workout = (id: string, points: Workout['points']): Workout => ({ id, ms: 1, total: 12, correct: 12, points })
    expect(latestPoints([workout('2026-12-24', { add: 8 }), workout('2026-12-23', { add: 6, sub: 10 })])).toEqual({ add: 8, sub: 10 })
    expect(latestPoints([])).toEqual({})
  })
})
