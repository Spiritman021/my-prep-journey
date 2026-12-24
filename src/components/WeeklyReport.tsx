import { useCallback } from 'react'
import { watchSessionsBetween } from '../data/sessions'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import { addDays, formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { weeklyReport, type StudyTime } from '../lib/report'
import { formatMinutes } from '../lib/timer'
import { Bar, Card, ErrorNotice, Loading } from './ui'

const shortDate = (day: string) => formatDateKey(day, { day: 'numeric', month: 'short' })

export function WeeklyReport({ uid, today }: { uid: string; today: string }) {
  const from = addDays(today, -6)
  const sessions = useSubscription(
    useCallback<Subscribe<StudyTime[]>>(
      (onData, onError) => watchSessionsBetween(uid, from, today, onData, onError),
      [uid, from, today],
    ),
  )
  const { total, subjects, missed } = weeklyReport(sessions.data ?? [])
  const most = subjects[0]?.minutes ?? 0

  return (
    <Card
      title="Weekly report"
      action={<p className="text-muted">{`${shortDate(from)} to ${shortDate(today)}`}</p>}
    >
      {sessions.loading ? (
        <Loading label="Loading your study time" />
      ) : sessions.error ? (
        <ErrorNotice message={dataErrorMessage(sessions.error)} onRetry={sessions.retry} />
      ) : total === 0 ? (
        <p className="text-muted">
          No study time in the last 7 days. Finish a timer and it will appear here by subject.
        </p>
      ) : (
        <>
          <p className="text-3xl font-bold tabular-nums">{formatMinutes(total)}</p>
          <p className="text-muted">studied in the last 7 days</p>
          <ul className="mt-4 space-y-3">
            {subjects.map(({ subject, minutes }) => (
              <li key={subject}>
                <Bar label={subject} value={formatMinutes(minutes)} percent={(minutes / most) * 100} />
              </li>
            ))}
          </ul>
          {missed.length > 0 && (
            <p className="mt-4">
              Not studied this week: <strong>{missed.join(', ')}</strong>
            </p>
          )}
        </>
      )}
    </Card>
  )
}
