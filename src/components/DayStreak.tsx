import type { useDays } from '../hooks/useDays'
import { useBestStreak } from '../hooks/useBestStreak'
import { formatDateKey, lastDays } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { dayProgress } from '../lib/plan'
import { currentStreak, longestStreak } from '../lib/streaks'
import { Card, ErrorNotice, Loading } from './ui'

interface DayStreakProps {
  uid: string
  today: string
  joined: string
  savedBest: number
  days: ReturnType<typeof useDays>
  onOpenDay: (day: string) => void
}

export function DayStreak({ uid, today, joined, savedBest, days, onOpenDay }: DayStreakProps) {
  const longest = days.data ? longestStreak(days.counted) : null
  const best = useBestStreak({ uid, saved: savedBest, longest })

  return (
    <Card title="Day streak">
      {days.loading ? (
        <Loading label="Loading your streak" />
      ) : days.error ? (
        <ErrorNotice message={dataErrorMessage(days.error)} onRetry={days.retry} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Count label="Current" value={currentStreak(days.counted, today)} />
            <Count label="Best" value={best} />
          </dl>
          <ol aria-label="Last 7 days" className="mt-4 grid grid-cols-7 gap-1.5">
            {lastDays(today, 7).map((day) => {
              const { total, percent, counts } = dayProgress(days.data?.get(day))
              const name = formatDateKey(day, { weekday: 'long', day: 'numeric', month: 'long' })
              const result = total === 0 ? 'no timetable' : `${percent}% done`
              return (
                <li key={day} className="min-w-0">
                  <button
                    type="button"
                    title={`${name}: ${result}`}
                    disabled={day < joined}
                    onClick={() => onOpenDay(day)}
                    className={`flex min-h-14 w-full flex-col items-center justify-center rounded-lg transition enabled:hover:opacity-80 ${
                      counts ? 'bg-accent text-on-accent' : 'bg-well text-muted'
                    } ${day === today ? 'ring-2 ring-control ring-offset-2 ring-offset-card' : ''}`}
                  >
                    <span aria-hidden="true" className="text-xs">
                      {formatDateKey(day, { weekday: 'short' })}
                    </span>
                    <span aria-hidden="true" className="text-sm font-semibold tabular-nums">
                      {total === 0 ? '–' : `${percent}%`}
                    </span>
                    <span className="sr-only">
                      {`${name}: ${result}${counts ? ', counts towards your streak' : ''}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="mt-3 text-sm text-muted">
            A day counts when at least 60% of its timetable is done. A day with no timetable breaks
            the streak. Press a day to open it.
          </p>
        </>
      )}
    </Card>
  )
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-well p-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">
        {`${value} ${value === 1 ? 'day' : 'days'}`}
      </dd>
    </div>
  )
}
