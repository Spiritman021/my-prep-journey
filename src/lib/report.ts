import { SUBJECTS, type Subject } from '../types'

export interface StudyTime {
  subject: Subject
  minutes: number
}

export interface WeeklyReport {
  total: number
  /** Every subject, most studied first. */
  subjects: StudyTime[]
  /** Subjects with no study time at all. */
  missed: Subject[]
}

export function weeklyReport(sessions: readonly StudyTime[]): WeeklyReport {
  const subjects = SUBJECTS.map((subject) => ({
    subject,
    minutes: sessions.reduce((sum, s) => sum + (s.subject === subject ? s.minutes : 0), 0),
  })).sort((a, b) => b.minutes - a.minutes)
  return {
    total: subjects.reduce((sum, s) => sum + s.minutes, 0),
    subjects,
    missed: subjects.filter((s) => s.minutes === 0).map((s) => s.subject),
  }
}
