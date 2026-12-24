import { SUBJECTS, type MockTest, type SectionScore, type Subject } from '../types'
import { isValidDateKey } from './dates'

export const MAX_MOCKS = 200
export const MAX_MOCK_NAME = 60
export const MAX_QUESTIONS = 300
export const MAX_MARKS = 1000
/** Section accuracy looks only at recent tests, so old weaknesses fade out. */
export const RECENT_MOCKS = 5

/** The usual bank exam marking: 1 for a correct answer, minus a quarter for a wrong one. */
export const usualMarks = (correct: number, wrong: number) => correct - wrong / 4

export function sortMocks(mocks: readonly MockTest[]): MockTest[] {
  return [...mocks].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)

export const totalMarks = (mock: Pick<MockTest, 'sections'>) =>
  sum(Object.values(mock.sections).map((s) => s.marks))

export const scorePercent = (mock: MockTest) => Math.round((totalMarks(mock) / mock.outOf) * 100)

/** Correct answers out of those attempted, or null when nothing was attempted. */
export function accuracy(sections: readonly SectionScore[]): number | null {
  const correct = sum(sections.map((s) => s.correct))
  const attempted = correct + sum(sections.map((s) => s.wrong))
  return attempted === 0 ? null : Math.round((correct / attempted) * 100)
}

export interface SectionAccuracy {
  subject: Subject
  percent: number
}

/** Accuracy by section over the latest tests, lowest first. Expects the newest test first. */
export function sectionAccuracy(newestFirst: readonly MockTest[]): SectionAccuracy[] {
  const recent = newestFirst.slice(0, RECENT_MOCKS)
  return SUBJECTS.flatMap((subject) => {
    const percent = accuracy(recent.flatMap((m) => m.sections[subject] ?? []))
    return percent === null ? [] : [{ subject, percent }]
  }).sort((a, b) => a.percent - b.percent)
}

const isCount = (n: number) => Number.isInteger(n) && n >= 0 && n <= MAX_QUESTIONS

export function mockError(mock: Omit<MockTest, 'id'>, today: string): string | null {
  if (!mock.name) return 'Enter the name of the mock test.'
  if (!isValidDateKey(mock.date)) return 'Choose the date you took it.'
  if (mock.date > today) return 'Choose today or an earlier date.'
  if (!Number.isInteger(mock.outOf) || mock.outOf < 1 || mock.outOf > MAX_MARKS) {
    return `Enter the total marks as a whole number, from 1 to ${MAX_MARKS}.`
  }
  const sections = Object.entries(mock.sections)
  if (sections.length === 0) return 'Enter correct and wrong answers for at least one section.'
  for (const [subject, { correct, wrong, marks }] of sections) {
    if (!isCount(correct) || !isCount(wrong)) {
      return `${subject}: enter whole numbers from 0 to ${MAX_QUESTIONS}.`
    }
    if (!Number.isFinite(marks) || Math.abs(marks) > MAX_MARKS) return `${subject}: check the marks.`
  }
  if (totalMarks(mock) > mock.outOf) return 'Your marks add up to more than the total marks.'
  return null
}
