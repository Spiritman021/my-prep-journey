import { useState } from 'react'

export interface TrendPoint {
  id: string
  value: number
  /** Shown above the chart while this point is picked. */
  name: string
  /** The value as text. */
  text: string
  /** Shown under the chart for the first and last point. */
  date: string
}

interface TrendChartProps {
  title: string
  /** Oldest first. */
  points: readonly TrendPoint[]
  /** The value at the top of the chart. The bottom is zero. */
  top: number
  unit?: string
  /** What the chart shows, for screen readers. */
  description: string
}

export function TrendChart({ title, points: values, top, unit = '', description }: TrendChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const points = values.map((point, i) => ({
    ...point,
    x: ((i + 0.5) / values.length) * 100,
    // A mock total below zero is possible with negative marking, but is drawn at zero.
    y: 100 - Math.min(100, Math.max(0, (point.value / top) * 100)),
  }))
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return null
  const shown = active === null ? last : (points[active] ?? last)

  return (
    <figure>
      <figcaption className="flex flex-wrap justify-between gap-x-3">
        <span className="font-medium">{title}</span>
        <span className="text-sm text-muted">
          {shown.name}: <strong className="text-ink tabular-nums">{shown.text}</strong>
        </span>
      </figcaption>
      <div className="mt-3 flex gap-2">
        <div aria-hidden="true" className="flex h-40 flex-col justify-between text-right text-xs text-muted tabular-nums">
          <span className="-translate-y-1/2">{`${top}${unit}`}</span>
          <span>{`${top / 2}${unit}`}</span>
          <span className="translate-y-1/2">{`0${unit}`}</span>
        </div>
        <div
          role="img"
          aria-label={description}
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
              key={p.id}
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
        <span>{first.date}</span>
        <span>{last.date}</span>
      </div>
    </figure>
  )
}
