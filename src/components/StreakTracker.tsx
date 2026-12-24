import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  MAX_ACTIVE_HABITS,
  MAX_HABIT_NAME_LENGTH,
  addHabit,
  archiveHabit,
  recalculateBestStreak,
  renameHabit,
  tickHabit,
  untickHabit,
} from '../data/habits'
import type { useDays } from '../hooks/useDays'
import type { Subscription } from '../hooks/useSubscription'
import { formatDateKey, lastDays } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { currentStreak, doneDatesFor } from '../lib/streaks'
import { cleanText } from '../lib/tasks'
import type { Habit } from '../types'
import { useNotify } from './Notifications'
import { Button, Card, Dialog, ErrorNotice, IconButton, Loading, Tick, inputClass } from './ui'

interface StreakTrackerProps {
  uid: string
  today: string
  habits: Subscription<Habit[]>
  days: ReturnType<typeof useDays>
}

export function StreakTracker({ uid, today, habits, days }: StreakTrackerProps) {
  const { watchSave } = useNotify()
  const [editing, setEditing] = useState(false)
  const latest = useRef(days.completedByDay)
  useEffect(() => {
    latest.current = days.completedByDay
  }, [days.completedByDay])

  const toggle = (habit: Habit) => {
    const done = doneDatesFor(habit.id, days.completedByDay)
    if (!done.has(today)) {
      const newStreak = currentStreak(done.add(today), today)
      watchSave(tickHabit(uid, today, habit, newStreak))
      return
    }
    watchSave(untickHabit(uid, today, habit.id))
    if (habit.bestStreak === currentStreak(done, today)) {
      const isTickedAgain = () => latest.current.get(today)?.includes(habit.id) ?? false
      watchSave(recalculateBestStreak(uid, today, habit, isTickedAgain))
    }
  }

  const failed = habits.error ?? days.error
  const list = habits.data ?? []

  return (
    <Card
      title="Streaks"
      action={
        list.length > 0 && (
          <Button variant="quiet" aria-pressed={editing} onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit habits'}
          </Button>
        )
      }
    >
      {failed ? (
        <ErrorNotice
          message={dataErrorMessage(failed)}
          onRetry={() => {
            if (habits.error) habits.retry()
            if (days.error) days.retry()
          }}
        />
      ) : habits.loading || days.loading ? (
        <Loading label="Loading habits" />
      ) : (
        <>
          {list.length === 0 && (
            <p className="text-muted">No habits yet. Add one you want to do every day.</p>
          )}
          <ul className="divide-y divide-line">
            {list.map((habit) =>
              editing ? (
                <EditHabitRow
                  key={habit.id}
                  habit={habit}
                  onRename={(name) => watchSave(renameHabit(uid, habit.id, name))}
                  onArchive={() => watchSave(archiveHabit(uid, habit.id))}
                />
              ) : (
                <HabitRow
                  key={habit.id}
                  habit={habit}
                  done={doneDatesFor(habit.id, days.completedByDay)}
                  today={today}
                  historyLoading={days.historyLoading}
                  onToggle={() => toggle(habit)}
                />
              ),
            )}
          </ul>
          {(editing || list.length === 0) && (
            <AddHabit
              full={list.length >= MAX_ACTIVE_HABITS}
              onAdd={(name) => watchSave(addHabit(uid, name))}
            />
          )}
        </>
      )}
    </Card>
  )
}

interface HabitRowProps {
  habit: Habit
  done: ReadonlySet<string>
  today: string
  historyLoading: boolean
  onToggle: () => void
}

function HabitRow({ habit, done, today, historyLoading, onToggle }: HabitRowProps) {
  const current = currentStreak(done, today)
  const best = Math.max(habit.bestStreak, current)
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  return (
    <li className="py-3">
      <div className="flex items-center gap-2">
        <Tick
          checked={done.has(today)}
          label={`${habit.name}, done today`}
          disabled={historyLoading}
          onChange={onToggle}
        />
        <span className="min-w-0 flex-1 font-medium break-words">{habit.name}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pl-2">
        <p className="text-muted">
          Current <strong className="text-ink">{historyLoading ? '…' : days(current)}</strong>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          Best <strong className="text-ink">{historyLoading ? '…' : days(best)}</strong>
        </p>
        <ol aria-label="Last 7 days" className="flex gap-1.5">
          {lastDays(today, 7).map((day) => {
            const isDone = done.has(day)
            const name = formatDateKey(day, { weekday: 'long', day: 'numeric', month: 'long' })
            return (
              <li
                key={day}
                title={`${name}: ${isDone ? 'done' : 'not done'}`}
                className={`flex size-8 items-center justify-center rounded-lg text-sm font-medium ${
                  isDone ? 'bg-accent text-on-accent' : 'bg-well text-muted'
                } ${day === today ? 'ring-2 ring-control ring-offset-2 ring-offset-card' : ''}`}
              >
                <span aria-hidden="true">{formatDateKey(day, { weekday: 'narrow' })}</span>
                <span className="sr-only">{`${name}: ${isDone ? 'done' : 'not done'}`}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </li>
  )
}

interface EditHabitRowProps {
  habit: Habit
  onRename: (name: string) => void
  onArchive: () => void
}

function EditHabitRow({ habit, onRename, onArchive }: EditHabitRowProps) {
  const [name, setName] = useState(habit.name)
  const [confirming, setConfirming] = useState(false)
  const clean = cleanText(name, MAX_HABIT_NAME_LENGTH)
  return (
    <li className="py-3">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (clean && clean !== habit.name) onRename(clean)
        }}
      >
        <input
          aria-label={`Name of habit: ${habit.name}`}
          className={inputClass}
          value={name}
          maxLength={MAX_HABIT_NAME_LENGTH}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={!clean || clean === habit.name}>
          Rename
        </Button>
        <IconButton icon="archive" label={`Archive habit: ${habit.name}`} onClick={() => setConfirming(true)} />
      </form>
      {confirming && (
        <Dialog title="Archive this habit?" onClose={() => setConfirming(false)}>
          <p className="break-words">“{habit.name}” will no longer appear on your dashboard.</p>
          <div className="mt-6 flex gap-3">
            <Button variant="primary" className="flex-1" onClick={onArchive}>
              Archive
            </Button>
            <Button className="flex-1" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </Dialog>
      )}
    </li>
  )
}

function AddHabit({ full, onAdd }: { full: boolean; onAdd: (name: string) => void }) {
  const [name, setName] = useState('')
  if (full) return <p className="mt-3 text-muted">You have reached {MAX_ACTIVE_HABITS} habits.</p>
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const clean = cleanText(name, MAX_HABIT_NAME_LENGTH)
    if (!clean) return
    onAdd(clean)
    setName('')
  }
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <input
        aria-label="New habit"
        className={inputClass}
        value={name}
        maxLength={MAX_HABIT_NAME_LENGTH}
        placeholder="Add a habit"
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" variant="primary" disabled={!name.trim()}>
        Add
      </Button>
    </form>
  )
}
