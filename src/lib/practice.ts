import { addDays } from './dates'
import { formatClock } from './timer'

export const OPS = {
  add: { name: 'Addition', sign: '+' },
  sub: { name: 'Subtraction', sign: '−' },
  mul: { name: 'Multiplication', sign: '×' },
  div: { name: 'Division', sign: '÷' },
  sqrt: { name: 'Square roots', sign: '√' },
  cbrt: { name: 'Cube roots', sign: '∛' },
  pow: { name: 'Squares and cubes', sign: 'x²' },
  toPercent: { name: 'Fraction to %', sign: '½' },
  toFraction: { name: '% to fraction', sign: '⅜' },
  percentOf: { name: '% of a number', sign: '%' },
} as const
export type Op = keyof typeof OPS
export const ALL_OPS = Object.keys(OPS) as Op[]

export const LEVELS = ['Beginner', 'Easy', 'Medium', 'Hard', 'Tough', 'Expert', 'Master'] as const
export const MAX_TABLE = 50

/** A round ends after a number of questions, or when the time is up. */
export type Limit = { questions: number } | { seconds: number }
export type TableAction = 'times' | 'divide' | 'both'

export type RoundConfig =
  | { kind: 'ops'; ops: Op[]; /** 1 to 7. */ level: number; limit: Limit }
  | { kind: 'tables'; tables: number[]; /** First numbers of the tens to multiply by. */ ranges: number[]; action: TableAction; limit: Limit }
  | { kind: 'daily'; date: string; points: Partial<Record<Op, number>> }

export interface Question {
  op: Op
  text: string
  /** Exactly what has to be typed. */
  answer: string
}

/** Returns a number from 0 up to 1, like Math.random. */
export type Random = () => number
type Range = readonly [number, number]

const between = (random: Random, [min, max]: Range) => min + Math.floor(random() * (max - min + 1))
const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)] as T

export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j] as T, result[i] as T]
  }
  return result
}

// One entry for each level.
const SUMS: Range[] = [[1, 9], [5, 30], [10, 99], [50, 300], [100, 999], [500, 5000], [1000, 9999]]
const PRODUCTS: [Range, Range][] = [
  [[2, 9], [2, 9]],
  [[2, 12], [2, 12]],
  [[11, 25], [2, 9]],
  [[11, 99], [2, 9]],
  [[11, 30], [11, 20]],
  [[11, 99], [11, 99]],
  [[100, 500], [11, 99]],
]
/** The divisor, then the answer. */
const DIVISIONS: [Range, Range][] = [
  [[2, 9], [2, 9]],
  [[2, 12], [2, 12]],
  [[3, 15], [5, 25]],
  [[3, 20], [11, 50]],
  [[11, 30], [11, 50]],
  [[11, 50], [20, 99]],
  [[11, 99], [50, 300]],
]
const SQUARES: Range[] = [[2, 10], [5, 15], [10, 25], [15, 35], [25, 50], [40, 75], [50, 99]]
const CUBES: Range[] = [[2, 5], [2, 8], [3, 12], [5, 15], [8, 20], [10, 25], [15, 35]]
const DENOMINATORS = [
  [2, 4, 5, 10],
  [3, 4, 5, 8],
  [3, 6, 8, 9],
  [6, 7, 8, 9, 12],
  [7, 9, 11, 12, 15],
  [11, 13, 14, 15, 16],
  [13, 14, 16, 17, 18, 19, 20],
]
/** Steps of the percentage, its range, then steps and range of the number. */
const PERCENTS: { step: number; percent: Range; of: number; number: Range }[] = [
  { step: 10, percent: [10, 50], of: 10, number: [20, 100] },
  { step: 10, percent: [10, 90], of: 10, number: [20, 300] },
  { step: 5, percent: [5, 95], of: 20, number: [40, 400] },
  { step: 5, percent: [15, 95], of: 20, number: [200, 1000] },
  { step: 1, percent: [2, 99], of: 50, number: [100, 500] },
  { step: 1, percent: [11, 99], of: 20, number: [100, 1000] },
  { step: 1, percent: [11, 99], of: 1, number: [101, 999] },
]

const hundredths = (value: number) => String(Math.round(value * 100) / 100)
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

export function makeQuestion(op: Op, level: number, random: Random): Question {
  const at = <T>(list: readonly T[]) => list[level - 1] as T
  const ask = (text: string, answer: number | string): Question => ({ op, text, answer: String(answer) })
  switch (op) {
    case 'add': {
      const [a, b] = [between(random, at(SUMS)), between(random, at(SUMS))]
      return ask(`${a} + ${b}`, a + b)
    }
    case 'sub': {
      const [a, b] = [between(random, at(SUMS)), between(random, at(SUMS))]
      return ask(`${Math.max(a, b)} − ${Math.min(a, b)}`, Math.abs(a - b))
    }
    case 'mul': {
      const [a, b] = at(PRODUCTS).map((range) => between(random, range)) as [number, number]
      return ask(`${a} × ${b}`, a * b)
    }
    case 'div': {
      const [divisor, answer] = at(DIVISIONS).map((range) => between(random, range)) as [number, number]
      return ask(`${divisor * answer} ÷ ${divisor}`, answer)
    }
    case 'sqrt': {
      const root = between(random, at(SQUARES))
      return ask(`√${root * root}`, root)
    }
    case 'cbrt': {
      const root = between(random, at(CUBES))
      return ask(`∛${root ** 3}`, root)
    }
    case 'pow': {
      // Cubes start at level 4, a little easier than the cube roots of that level.
      if (level >= 4 && random() < 0.4) {
        const n = between(random, CUBES[level - 2] as Range)
        return ask(`${n}³`, n ** 3)
      }
      const n = between(random, at(SQUARES))
      return ask(`${n}²`, n * n)
    }
    case 'toPercent':
    case 'toFraction': {
      const bottom = pick(random, at(DENOMINATORS))
      let top = between(random, [1, bottom - 1])
      while (gcd(top, bottom) !== 1) top = between(random, [1, bottom - 1])
      const percent = hundredths((top / bottom) * 100)
      return op === 'toPercent'
        ? ask(`${top}/${bottom} as a %`, percent)
        : ask(`${percent}% as a fraction`, `${top}/${bottom}`)
    }
    case 'percentOf': {
      const { step, percent, of, number } = at(PERCENTS)
      const p = between(random, [percent[0] / step, percent[1] / step]) * step
      const n = between(random, [Math.ceil(number[0] / of), Math.floor(number[1] / of)]) * of
      return ask(`${p}% of ${n}`, hundredths((p * n) / 100))
    }
  }
}

export const DAILY_QUESTIONS = 12
/** More than anyone answers before the time is up. */
const TIMED_QUESTIONS = 500
/** "All" is offered for tables only while it stays a sensible length. */
export const MAX_ALL = 100

export const RANGES = [1, 11, 21, 31, 41] as const
const multipliers = (ranges: readonly number[]) =>
  ranges.flatMap((first) => Array.from({ length: 10 }, (_, i) => first + i))

export const tableQuestionCount = (tables: readonly number[], ranges: readonly number[]) =>
  tables.length * ranges.length * 10

function tableQuestions(config: Extract<RoundConfig, { kind: 'tables' }>, random: Random): Question[] {
  return config.tables.flatMap((table) =>
    multipliers(config.ranges).map((n): Question => {
      const divide = config.action === 'divide' || (config.action === 'both' && random() < 0.5)
      return divide
        ? { op: 'div', text: `${table * n} ÷ ${table}`, answer: String(n) }
        : { op: 'mul', text: `${table} × ${n}`, answer: String(table * n) }
    }),
  )
}

/** All questions of a round. The same question never comes twice in a row if there are others. */
export function makeRound(config: RoundConfig, random: Random = Math.random): Question[] {
  if (config.kind === 'daily') {
    const ops = Object.keys(config.points) as Op[]
    const order = shuffle(Array.from({ length: DAILY_QUESTIONS }, (_, i) => ops[i % ops.length] as Op), random)
    return withoutRepeats(order.length, (i) => {
      const op = order[i] as Op
      return makeQuestion(op, levelOf(config.points[op]), random)
    })
  }
  const count = 'seconds' in config.limit ? TIMED_QUESTIONS : config.limit.questions
  if (config.kind === 'ops') {
    return withoutRepeats(count, () => makeQuestion(pick(random, config.ops), config.level, random))
  }
  // Every fact comes once before any comes again.
  const round: Question[] = []
  while (round.length < count) round.push(...shuffle(tableQuestions(config, random), random))
  return round.slice(0, count)
}

function withoutRepeats(count: number, make: (index: number) => Question): Question[] {
  const round: Question[] = []
  for (let i = 0; i < count; i++) {
    let next = make(i)
    for (let tries = 0; tries < 5 && next.text === round[i - 1]?.text; tries++) next = make(i)
    round.push(next)
  }
  return round
}

/** Rounds with the same key are the same exercise, so their speeds can be compared. */
export function roundKey(config: Exclude<RoundConfig, { kind: 'daily' }>): string {
  const limit = 'seconds' in config.limit ? `t${config.limit.seconds}` : `q${config.limit.questions}`
  if (config.kind === 'ops') {
    const ops = ALL_OPS.filter((op) => config.ops.includes(op)).map((op) => ALL_OPS.indexOf(op))
    return `ops-${ops.join('')}-${config.level}-${limit}`
  }
  // The chosen tables as one short number, because all 50 would not fit.
  const tables = config.tables.reduce((bits, table) => bits | (1n << BigInt(table)), 0n).toString(36)
  const ranges = RANGES.filter((r) => config.ranges.includes(r)).map((r) => (r - 1) / 10)
  return `tables-${tables}-${ranges.join('')}-${config.action}-${limit}`
}

// ---- Playing ----

export interface Answered {
  text: string
  answer: string
  /** The first wrong answer, or null when it was right at once. */
  wrong: string | null
}

export interface Play {
  questions: readonly Question[]
  typed: string
  /** The latest wrong answer to the open question. */
  lastWrong: string | null
  firstWrong: string | null
  tries: number
  answered: readonly Answered[]
}

export const startPlay = (questions: readonly Question[]): Play => ({
  questions,
  typed: '',
  lastWrong: null,
  firstWrong: null,
  tries: 0,
  answered: [],
})

/**
 * Handles one key: a digit, "." or "/", or "back". An answer is checked as soon as it is
 * as long as the right one, so there is no key to press after it.
 */
export function pressKey(play: Play, key: string): Play {
  const question = play.questions[play.answered.length]
  if (!question) return play
  if (key === 'back') return { ...play, typed: play.typed.slice(0, -1), lastWrong: null }
  const typed = play.typed + key
  if (typed.length < question.answer.length) return { ...play, typed, lastWrong: null }
  if (typed !== question.answer) {
    return { ...play, typed: '', lastWrong: typed, firstWrong: play.firstWrong ?? typed, tries: play.tries + 1 }
  }
  return {
    ...startPlay(play.questions),
    answered: [...play.answered, { text: question.text, answer: question.answer, wrong: play.firstWrong }],
  }
}

export const rightCount = (answered: readonly Answered[]) => answered.filter((a) => a.wrong === null).length

// ---- Progress ----

/** One finished round, saved to users/{uid}/rounds/{id}. */
export interface Round {
  id: string
  key: string
  date: string
  /** When it was finished, in milliseconds. */
  at: number
  /** How long it took, in milliseconds. */
  ms: number
  total: number
  /** Right at the first try. */
  correct: number
}

/** Right answers a minute, so accuracy counts as well as time. */
export const speed = ({ correct, ms }: Pick<Round, 'correct' | 'ms'>) => (correct * 60_000) / Math.max(ms, 1)

export const newestFirst = (rounds: readonly Round[]) => [...rounds].sort((a, b) => b.at - a.at)

export const fastest = (rounds: readonly Round[], count: number) =>
  [...rounds].sort((a, b) => speed(b) - speed(a) || a.at - b.at).slice(0, count)

/** For example "00:26.1". */
export function formatTime(ms: number): string {
  const tenths = Math.round(ms / 100)
  return `${formatClock(Math.floor(tenths / 10) * 1000)}.${tenths % 10}`
}

// ---- Daily workout ----

/** One finished workout, saved to users/{uid}/workouts/{date}. */
export interface Workout {
  /** The date, YYYY-MM-DD. */
  id: string
  ms: number
  total: number
  correct: number
  /** Points of each operation after this workout. */
  points: Partial<Record<Op, number>>
}

export const DEFAULT_DAILY_OPS: Op[] = ['add', 'sub', 'mul', 'div']
const POINTS_PER_LEVEL = 4
export const FIRST_POINTS = POINTS_PER_LEVEL
const LAST_POINTS = POINTS_PER_LEVEL * LEVELS.length

export const levelOf = (points = FIRST_POINTS) => Math.floor(points / POINTS_PER_LEVEL)
/** How far to the next level, in percent. */
export const levelPercent = (points = FIRST_POINTS) =>
  points >= LAST_POINTS ? 100 : ((points % POINTS_PER_LEVEL) / POINTS_PER_LEVEL) * 100

/** The last 12 weeks, each from Monday to Sunday, up to the end of this week. */
export function heatmapDays(today: string): string[] {
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
  return Array.from({ length: 84 }, (_, i) => addDays(today, i - sinceMonday - 77))
}

/** The latest points of every operation. One left out for a while keeps its level. */
export function latestPoints(workouts: readonly Workout[]): Partial<Record<Op, number>> {
  const oldestFirst = [...workouts].sort((a, b) => a.id.localeCompare(b.id))
  return Object.assign({}, ...oldestFirst.map((w) => w.points)) as Partial<Record<Op, number>>
}

/** All right: 2 points up. Less than half right: 1 point down. Four points make a level. */
export function nextPoints(
  before: Partial<Record<Op, number>>,
  questions: readonly Question[],
  answered: readonly Answered[],
): Partial<Record<Op, number>> {
  const result = { ...before }
  for (const op of Object.keys(before) as Op[]) {
    const mine = answered.filter((_, i) => questions[i]?.op === op)
    if (mine.length === 0) continue
    const right = rightCount(mine)
    const change = right === mine.length ? 2 : right * 2 < mine.length ? -1 : 0
    result[op] = Math.min(LAST_POINTS, Math.max(FIRST_POINTS, (before[op] ?? FIRST_POINTS) + change))
  }
  return result
}
