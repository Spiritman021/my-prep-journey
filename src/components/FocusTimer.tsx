import { useCallback, useState } from 'react'
import { watchMinutesOn } from '../data/sessions'
import type { FocusTimerControls } from '../hooks/useFocusTimer'
import { useSubscription, type Subscribe } from '../hooks/useSubscription'
import { dataErrorMessage } from '../lib/errors'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES, formatClock, formatMinutes } from '../lib/timer'
import { SUBJECTS, type Subject } from '../types'
import { Button, Card, ErrorNotice, Field, Loading } from './ui'

const MODES = {
  '25/5': { focus: 25, break: 5 },
  '50/10': { focus: 50, break: 10 },
  Custom: null,
}
type Mode = keyof typeof MODES

/** Whole minutes within the limits, or null when the entry is not valid. */
function parseMinutes(text: string, min: number, max: number): number | null {
  const value = Number(text)
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

interface TodayTotalProps {
  uid: string
  today: string
  goalMinutes: number
}

interface FocusTimerProps extends TodayTotalProps {
  timer: FocusTimerControls
}

export function FocusTimer({ uid, today, goalMinutes, timer }: FocusTimerProps) {
  const [mode, setMode] = useState<Mode>('25/5')
  const [subject, setSubject] = useState<Subject>('Quant')
  const [customFocus, setCustomFocus] = useState('40')
  const [customBreak, setCustomBreak] = useState('5')

  const preset = MODES[mode]
  const focusMinutes = preset ? preset.focus : parseMinutes(customFocus, 1, MAX_FOCUS_MINUTES)
  const breakMinutes = preset ? preset.break : parseMinutes(customBreak, 0, MAX_BREAK_MINUTES)
  const { state } = timer

  return (
    <Card title="Focus timer">
      {state.status === 'idle' ? (
        <div className="space-y-4">
          <p className="text-muted">
            Start a task from your timetable, or run a free session here. Free sessions add study time
            but do not complete a task.
          </p>
          <Choices label="Length" options={Object.keys(MODES) as Mode[]} value={mode} onChange={setMode} />
          {mode === 'Custom' && (
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Focus (min)"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_FOCUS_MINUTES}
                value={customFocus}
                onChange={(e) => setCustomFocus(e.target.value)}
              />
              <Field
                label="Break (min)"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_BREAK_MINUTES}
                value={customBreak}
                onChange={(e) => setCustomBreak(e.target.value)}
              />
            </div>
          )}
          <Choices label="Subject" options={SUBJECTS} value={subject} onChange={setSubject} />
        </div>
      ) : (
        <p className="text-center text-lg font-medium break-words">
          {state.phase === 'focus' ? (state.task?.text ?? state.subject) : 'Break'}
          {state.status === 'paused' && <span className="text-muted"> (paused)</span>}
        </p>
      )}

      <p role="timer" className="my-5 text-center text-7xl font-bold tracking-tight tabular-nums">
        {state.status === 'idle' ? formatClock((focusMinutes ?? 0) * 60_000) : formatClock(timer.remaining)}
      </p>

      <div className="flex gap-3">
        {state.status === 'idle' && (
          <Button
            variant="primary"
            className="flex-1"
            disabled={focusMinutes === null || breakMinutes === null}
            onClick={() => {
              if (focusMinutes !== null && breakMinutes !== null) {
                timer.start({ subject, focusMinutes, breakMinutes, task: null })
              }
            }}
          >
            Start
          </Button>
        )}
        {state.status === 'running' && (
          <Button variant="primary" className="flex-1" onClick={timer.pause}>
            Pause
          </Button>
        )}
        {state.status === 'paused' && (
          <Button variant="primary" className="flex-1" onClick={timer.resume}>
            Resume
          </Button>
        )}
        {state.status !== 'idle' && (
          <Button className="flex-1" onClick={timer.reset}>
            Reset
          </Button>
        )}
      </div>
      {state.status === 'idle' && (focusMinutes === null || breakMinutes === null) && (
        <p role="alert" className="mt-3 text-danger">
          Use whole minutes: focus 1 to {MAX_FOCUS_MINUTES}, break 0 to {MAX_BREAK_MINUTES}.
        </p>
      )}
      <p role="status" className={timer.message ? 'mt-3 text-center font-medium text-accent' : ''}>
        {timer.message}
      </p>

      <TodayTotal uid={uid} today={today} goalMinutes={goalMinutes} />
    </Card>
  )
}

interface ChoicesProps<T extends string> {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
}

function Choices<T extends string>({ label, options, value, onChange }: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center rounded-xl border border-control px-3.5 transition has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={label}
              className="sr-only"
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function TodayTotal({ uid, today, goalMinutes }: TodayTotalProps) {
  const minutes = useSubscription(
    useCallback<Subscribe<number>>(
      (onData, onError) => watchMinutesOn(uid, today, onData, onError),
      [uid, today],
    ),
  )
  return (
    <div className="mt-6 border-t border-line pt-4">
      {minutes.loading ? (
        <Loading label="Loading today's study time" />
      ) : minutes.data === undefined ? (
        <ErrorNotice message={dataErrorMessage(minutes.error)} onRetry={minutes.retry} />
      ) : (
        <>
          <p className="flex flex-wrap justify-between gap-x-3">
            <span>
              Today: <strong className="tabular-nums">{formatMinutes(minutes.data)}</strong>
            </span>
            <span className="text-muted">Goal: {formatMinutes(goalMinutes)}</span>
          </p>
          <div
            role="progressbar"
            aria-label="Study time towards today's goal"
            aria-valuemin={0}
            aria-valuemax={goalMinutes}
            aria-valuenow={Math.min(minutes.data, goalMinutes)}
            aria-valuetext={`${formatMinutes(minutes.data)} of ${formatMinutes(goalMinutes)}`}
            className="mt-2 h-3 overflow-hidden rounded-full bg-well"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${Math.min(100, (minutes.data / goalMinutes) * 100)}%` }}
            />
          </div>
          {minutes.data >= goalMinutes && <p className="mt-2 font-medium">Daily goal reached.</p>}
        </>
      )}
    </div>
  )
}
