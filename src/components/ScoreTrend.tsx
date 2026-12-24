import { useState } from 'react'
import { formatDateKey } from '../lib/dates'
import { scorePercent } from '../lib/mocks'
import type { MockTest } from '../types'

const shortDate = (key: string) => formatDateKey(key, { day: 'numeric', month: 'short' })

/** Score of each test as a percentage, oldest on the left. The list below has every number. */
export function ScoreTrend({ mocks }: { mocks: readonly MockTest[] }) {
  const [active, setActive] = useState<number | null>(null)
  const points = mocks.map((mock, i) => {
    const percent = scorePercent(mock)
    return {
      mock,
      percent,
      x: ((i + 0.5) / mocks.length) * 100,
      // A total below zero is possible with negative marking, but is drawn at zero.
      y: 100 - Math.min(100, Math.max(0, percent)),
    }
  })
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return null
  const shown = active === null ? last : (points[active] ?? last)

  return (
    <figure>
      <figcaption className="flex flex-wrap justify-between gap-x-3">
        <span className="font-medium">Score trend</span>
        <span className="text-sm text-muted">
          {shown.mock.name}, {shortDate(shown.mock.date)}:{' '}
          <strong className="text-ink tabular-nums">{shown.percent}%</strong>
        </span>
      </figcaption>
      <div className="mt-3 flex gap-2">
        <div aria-hidden="true" className="flex h-40 flex-col justify-between text-right text-xs text-muted tabular-nums">
          <span className="-translate-y-1/2">100%</span>
          <span>50%</span>
          <span className="translate-y-1/2">0%</span>
        </div>
        <div
          role="img"
          aria-label={`Scores from ${mocks.length} mock tests, from ${first.percent}% on ${shortDate(first.mock.date)} to ${last.percent}% on ${shortDate(last.mock.date)}`}
          className="relative h-40 min-w-0 flex-1"
          onPointerLeave={() => setActive(null)}
        >
          {[0, 50, 100].map((y) => (
            <div key={y} className="absolute inset-x-0 h-px bg-line" style={{ top: `${y}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <polyline
              points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map((p, i) => (
            <div
              key={p.mock.id}
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
              className="absolute inset-y-0"
              style={{ left: `${(i / points.length) * 100}%`, width: `${100 / points.length}%` }}
            >
              {active === i && <div className="absolute inset-y-0 left-1/2 w-px bg-control" />}
              <div
                className={`absolute left-1/2 -translate-1/2 rounded-full bg-accent ring-2 ring-card ${p === shown ? 'size-3.5' : 'size-2.5'}`}
                style={{ top: `${p.y}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 flex justify-between pl-10 text-xs text-muted">
        <span>{shortDate(first.mock.date)}</span>
        <span>{shortDate(last.mock.date)}</span>
      </div>
    </figure>
  )
}
