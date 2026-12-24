import type { Goal } from '../types'
import { examCountdown, isValidDateKey } from './dates'
import { cleanText } from './plan'

export const MAX_GOALS = 20
export const MAX_GOAL_LENGTH = 100
export const MAX_TASKS_PER_GOAL = 100

export type GoalDetails = Pick<Goal, 'text' | 'subject' | 'date'>

/** Goals still to reach first, each group with the nearest date first. */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  return [...goals].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  )
}

export function dueLabel(date: string, today: string): string {
  const due = examCountdown(date, today)
  if (due.kind === 'today') return 'Due today'
  const days = `${due.days} ${due.days === 1 ? 'day' : 'days'}`
  return due.kind === 'upcoming' ? `${days} left` : `${days} overdue`
}

/** `savedDate` lets an overdue goal be renamed without having to move its date. */
export function goalError(goal: Pick<Goal, 'text' | 'date'>, today: string, savedDate = ''): string | null {
  if (!cleanText(goal.text, MAX_GOAL_LENGTH)) return 'Enter your mini goal.'
  if (!isValidDateKey(goal.date)) return 'Choose a target date.'
  if (goal.date < today && goal.date !== savedDate) return 'Choose today or a later date.'
  return null
}

export interface GoalProgress {
  total: number
  done: number
  percent: number
}

export function goalProgress(goal: Goal): GoalProgress {
  const states = Object.values(goal.tasks)
  const done = states.filter(Boolean).length
  return {
    total: states.length,
    done,
    percent: states.length === 0 ? 0 : Math.floor((done / states.length) * 100),
  }
}

export function goalOfTask(goals: readonly Goal[], taskId: string): Goal | undefined {
  return goals.find((goal) => taskId in goal.tasks)
}
