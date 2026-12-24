import type { Timestamp } from 'firebase/firestore'

export const SUBJECTS = [
  'Quant',
  'Reasoning',
  'English',
  'Banking Awareness',
  'Current Affairs',
] as const

export type Subject = (typeof SUBJECTS)[number]

export interface UserProfile {
  displayName: string
  email: string
  photoURL: string
  /** Empty until onboarding is finished. */
  examName: string
  /** YYYY-MM-DD, or empty until onboarding is finished. */
  examDate: string
  dailyGoalMinutes: number
  createdAt: Timestamp
}

export type ExamDetails = Pick<UserProfile, 'examName' | 'examDate' | 'dailyGoalMinutes'>

export interface Task {
  id: string
  text: string
  done: boolean
}

export interface DayDoc {
  tasks: Task[]
  completedHabitIds: string[]
}

export interface Habit {
  id: string
  name: string
  archived: boolean
  bestStreak: number
  createdAtMs: number
}

/** A finished focus session, as plain data. Written once to users/{uid}/sessions/{id}. */
export interface CompletedSession {
  id: string
  subject: Subject
  minutes: number
  startedAt: number
  endedAt: number
}
