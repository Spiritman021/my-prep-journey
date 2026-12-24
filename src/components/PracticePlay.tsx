import { useCallback, useEffect, useRef, useState } from 'react'
import {
  makeRound,
  pressKey,
  startPlay,
  type Answered,
  type Op,
  type Question,
  type RoundConfig,
} from '../lib/practice'
import { formatClock } from '../lib/timer'
import { Icon, IconButton } from './ui'

export interface FinishedPlay {
  questions: readonly Question[]
  answered: readonly Answered[]
  /** How long it took. */
  ms: number
  endedAt: number
}

const MAX_MS = 86_400_000

/** The extra key some questions need, and how to write their answer. */
const HINTS: Partial<Record<Op, { key: string; hint: string }>> = {
  toPercent: { key: '.', hint: 'Up to 2 decimals, for example 66.67' },
  percentOf: { key: '.', hint: 'Up to 2 decimals' },
  toFraction: { key: '/', hint: 'In lowest terms, for example 3/8' },
}

interface PracticePlayProps {
  config: RoundConfig
  onFinish: (play: FinishedPlay) => void
  onQuit: () => void
}

export function PracticePlay({ config, onFinish, onQuit }: PracticePlayProps) {
  const [startedAt] = useState(() => Date.now())
  const [play, setPlay] = useState(() => startPlay(makeRound(config)))
  const limitMs = config.kind !== 'daily' && 'seconds' in config.limit ? config.limit.seconds * 1000 : null
  const { questions, answered, typed, lastWrong, tries } = play
  const question = questions[answered.length]

  const press = useCallback((key: string) => setPlay((current) => pressKey(current, key)), [])

  // The newest answers, for when the time runs out.
  const latest = useRef({ play, onFinish })
  useEffect(() => {
    latest.current = { play, onFinish }
  })
  const finished = useRef(false)
  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    const { play: last, onFinish: report } = latest.current
    const endedAt = Date.now()
    const ms = Math.min(Math.max(1, endedAt - startedAt), limitMs ?? MAX_MS)
    report({ questions: last.questions, answered: last.answered, ms, endedAt })
  }, [startedAt, limitMs])

  useEffect(() => {
    if (!question) finish()
  }, [question, finish])

  useEffect(() => {
    if (limitMs === null) return
    const check = () => {
      if (Date.now() - startedAt >= limitMs) finish()
    }
    const end = window.setTimeout(check, Math.max(0, startedAt + limitMs - Date.now()) + 5)
    // Covers waking from sleep, when the timeout may still be waiting.
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(end)
      document.removeEventListener('visibilitychange', check)
    }
  }, [limitMs, startedAt, finish])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Backspace') press('back')
      else if (/^[\d./]$/.test(event.key)) press(event.key)
      else return
      // Firefox opens its search bar on "/".
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [press])

  if (!question) return null
  const extra = HINTS[question.op]
  return (
    <div className="mx-auto flex h-full max-w-md flex-col overflow-y-auto px-4 pb-4">
      <h1 className="sr-only">Practice round</h1>
      <div className="flex items-center justify-between py-3">
        <IconButton icon="back" label="Quit this round" onClick={onQuit} />
        <p className="font-medium text-muted tabular-nums">
          {limitMs === null ? `${answered.length + 1} of ${questions.length}` : `${answered.length} answered`}
        </p>
        <Clock startedAt={startedAt} limitMs={limitMs} />
      </div>
      {limitMs === null && (
        <div aria-hidden="true" className="h-1.5 shrink-0 overflow-hidden rounded-full bg-well">
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${(answered.length / questions.length) * 100}%` }}
          />
        </div>
      )}
      <div className="flex flex-1 flex-col items-center justify-center py-3 text-center">
        <p aria-live="polite" className="text-4xl font-bold tabular-nums">
          {question.text}
        </p>
        <p
          aria-label="Your answer"
          role="group"
          className={`mt-4 min-h-14 min-w-40 border-b-2 px-3 text-4xl font-semibold tabular-nums ${
            lastWrong === null ? 'border-accent' : 'border-danger'
          }`}
        >
          {typed}
        </p>
        <p role="status" className="mt-2 min-h-6 text-danger">
          {/* The key makes a second wrong answer be read out too. */}
          {lastWrong !== null && <span key={tries}>{`${lastWrong} is not right. Try again.`}</span>}
        </p>
        <p className="min-h-5 text-sm text-muted">{extra?.hint}</p>
      </div>
      <div className="grid shrink-0 touch-manipulation grid-cols-3 gap-2 select-none">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((key) => (
          <Key key={key} value={key} onPress={press} />
        ))}
        {extra ? <Key value={extra.key} label={extra.key === '.' ? 'Decimal point' : 'Slash'} onPress={press} /> : <span />}
        <Key value="0" onPress={press} />
        <Key value="back" label="Delete a digit" onPress={press} />
      </div>
    </div>
  )
}

interface KeyProps {
  value: string
  label?: string
  onPress: (key: string) => void
}

function Key({ value, label, onPress }: KeyProps) {
  return (
    <button
      type="button"
      aria-label={label}
      // Reacts on touch, not release, so fast typing with two thumbs loses nothing.
      onPointerDown={(event) => event.button === 0 && onPress(value)}
      // Only presses without a pointer: a keyboard or a screen reader.
      onClick={(event) => event.detail === 0 && onPress(value)}
      className="flex h-[clamp(3rem,9dvh,4.25rem)] items-center justify-center rounded-xl border border-control bg-card text-2xl font-semibold active:bg-well"
    >
      {value === 'back' ? <Icon name="backspace" className="size-7" /> : value}
    </button>
  )
}

/** Time left in a timed round, or time taken so far. */
function Clock({ startedAt, limitMs }: { startedAt: number; limitMs: number | null }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [])
  const elapsed = Math.max(0, now - startedAt)
  // The clock rounds up, which is right for a countdown but not for counting up.
  const shown = limitMs === null ? Math.floor(elapsed / 1000) * 1000 : Math.max(0, limitMs - elapsed)
  return (
    <p role="timer" aria-label={limitMs === null ? 'Time taken' : 'Time left'} className="min-w-11 font-semibold tabular-nums">
      {formatClock(shown)}
    </p>
  )
}
