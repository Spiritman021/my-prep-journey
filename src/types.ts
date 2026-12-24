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
  /** Missing on profiles made before day streaks existed. */
  bestStreak?: number
  createdAt: Timestamp
}

export type ExamDetails = Pick<UserProfile, 'examName' | 'examDate' | 'dailyGoalMinutes'>

/** One entry in a day's timetable. */
export interface PlanTask {
  id: string
  text: string
  subject: Subject
  /** Length of this task's timer. */
  minutes: number
  /** Planned start as HH:MM, or empty. */
  time: string
}

/** A smaller target on the way to the exam. */
export interface Goal {
  id: string
  text: string
  /** Empty when the goal is not about one subject. */
  subject: Subject | ''
  /** Target date, YYYY-MM-DD. */
  date: string
  done: boolean
  /** Timetable tasks planned for this goal, and whether each one is done. */
  tasks: Record<string, boolean>
}

export interface DayDoc {
  plan: PlanTask[]
  /** Tasks whose timer ran to the end, or that were marked done by hand. */
  doneTaskIds: string[]
}

/** The timetable task a timer was started for. */
export interface TimerTask {
  id: string
  text: string
  /** The day the task is planned on, which gets the credit even if it ends after midnight. */
  date: string
  /** The mini goal this task is part of. */
  goalId: string | null
}

/** A finished focus session, as plain data. Written once to users/{uid}/sessions/{id}. */
export interface CompletedSession {
  id: string
  subject: Subject
  minutes: number
  startedAt: number
  endedAt: number
  /** Null for a free focus session. */
  task: TimerTask | null
}

export interface SectionScore {
  correct: number
  wrong: number
  marks: number
}

/** One class of a course, as it is planned. */
export interface Lesson {
  title: string
  subject: Subject
}

/** A list of classes that every user sees, first class first. */
export interface Course {
  id: string
  name: string
  subject: Subject
  classes: string[]
}

/** What one user ticked or undid in a class list. */
export interface ClassMarks {
  /** Names of the classes ticked in the list. */
  done: string[]
  /** Finished tasks from earlier days that no longer count, because the class was undone. */
  ignoredTaskIds: string[]
}

export interface MockTest {
  id: string
  name: string
  /** The day it was taken, YYYY-MM-DD. */
  date: string
  /** Total marks of the whole test. */
  outOf: number
  /** Only the sections that were in this test. */
  sections: Partial<Record<Subject, SectionScore>>
}

export const MISTAKE_REASONS = ['Concept', 'Calculation', 'Guess'] as const
export type MistakeReason = (typeof MISTAKE_REASONS)[number]

/** A question the user got wrong and wants to see again. */
export interface Mistake {
  id: string
  question: string
  /** The right answer or what to remember, or empty. */
  lesson: string
  subject: Subject
  reason: MistakeReason
  /** The day it was added, YYYY-MM-DD. */
  date: string
  /** True once the user has got it right. */
  done: boolean
}

export type TopicStatus = 'new' | 'learning' | 'revised'

export interface Topic {
  id: string
  name: string
  subject: Subject
  status: TopicStatus
}

/** A task that is added to every day. */
export interface RepeatingTask extends PlanTask {
  /** The last day it was added to. Earlier days are never filled again. */
  filledTo: string
}
