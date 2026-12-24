import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { saveItem } from '../data/items'
import { useItems } from '../hooks/useItems'
import { useViewStack } from '../hooks/useViewStack'
import { currentStreak, longestStreak } from '../lib/streaks'
import { dataErrorMessage } from '../lib/errors'
import { newTaskId } from '../lib/plan'
import {
  ALL_OPS,
  DAILY_QUESTIONS,
  DEFAULT_DAILY_OPS,
  FIRST_POINTS,
  LEVELS,
  OPS,
  heatmapDays,
  latestPoints,
  levelOf,
  levelPercent,
  nextPoints,
  rightCount,
  roundKey,
  speed,
  type Op,
  type Round,
  type RoundConfig,
  type Workout,
} from '../lib/practice'
import { useNotify } from './Notifications'
import { PracticePlay, type FinishedPlay } from './PracticePlay'
import { PracticeResults } from './PracticeResults'
import { DEFAULT_OPS_SETUP, DEFAULT_TABLES_SETUP, LearnTables, OpsSetup, TablesSetup } from './PracticeSetup'
import { Bar, Button, Card, Choice, ErrorNotice, IconButton, Loading } from './ui'

type View =
  | { name: 'ops' | 'tables' | 'learn' }
  | { name: 'play'; id: string; config: RoundConfig }
  | { name: 'results'; id: string; config: RoundConfig; play: FinishedPlay }

export function Practice({ uid, today }: { uid: string; today: string }) {
  const { watchSave } = useNotify()
  const workouts = useItems<Workout>(uid, 'workouts')
  const { view, open, replace, back, closeAll } = useViewStack<View>()
  const [opsSetup, setOpsSetup] = useState(DEFAULT_OPS_SETUP)
  const [tablesSetup, setTablesSetup] = useState(DEFAULT_TABLES_SETUP)

  const playView = (config: RoundConfig): View => ({ name: 'play', id: newTaskId(Date.now()), config })

  const finish = (id: string, config: RoundConfig, play: FinishedPlay) => {
    const { ms, answered, questions, endedAt } = play
    const score = { ms, total: answered.length, correct: rightCount(answered) }
    if (config.kind === 'daily') {
      const points = nextPoints(config.points, questions, answered)
      watchSave(saveItem<Workout>(uid, 'workouts', { id: config.date, ...score, points }))
    } else if (answered.length > 0) {
      const round: Round = { id, key: roundKey(config), date: today, at: endedAt, ...score }
      watchSave(saveItem(uid, 'rounds', round))
    }
    replace({ name: 'results', id, config, play })
  }

  return (
    <>
      <Card title="Daily workout">
        {workouts.loading ? (
          <Loading label="Loading your workouts" />
        ) : workouts.error ? (
          <ErrorNotice message={dataErrorMessage(workouts.error)} onRetry={workouts.retry} />
        ) : (
          <DailyWorkout
            workouts={workouts.data ?? []}
            today={today}
            onStart={(points) => open(playView({ kind: 'daily', date: today, points }))}
          />
        )}
      </Card>
      <div className="grid min-w-0 gap-4 lg:gap-6">
        <Card title="Practise a skill">
          <ul className="grid grid-cols-2 gap-2">
            {ALL_OPS.map((op) => (
              <li key={op}>
                <Button
                  className="h-full w-full justify-start! text-left"
                  onClick={() => {
                    setOpsSetup({ ...opsSetup, ops: [op] })
                    open({ name: 'ops' })
                  }}
                >
                  <span aria-hidden="true" className="min-w-6 text-center font-semibold whitespace-nowrap text-accent">
                    {OPS[op].sign}
                  </span>
                  {OPS[op].name}
                </Button>
              </li>
            ))}
          </ul>
          <Button
            className="mt-2 w-full"
            onClick={() => {
              setOpsSetup({ ...opsSetup, ops: DEFAULT_DAILY_OPS })
              open({ name: 'ops' })
            }}
          >
            Mixed practice
          </Button>
        </Card>
        <Card title="Multiplication tables">
          <p className="text-muted">Tables from 1 to 50. Read them first, then practise.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button onClick={() => open({ name: 'learn' })}>Read tables</Button>
            <Button variant="primary" onClick={() => open({ name: 'tables' })}>
              Practise tables
            </Button>
          </div>
        </Card>
      </div>
      {view && (
        <FullScreen onBack={back} onClosed={closeAll}>
          {view.name === 'play' ? (
            <PracticePlay
              key={view.id}
              config={view.config}
              onFinish={(play) => finish(view.id, view.config, play)}
              onQuit={back}
            />
          ) : view.name === 'results' ? (
            <Page key={view.id} title="Your result" onBack={back}>
              <PracticeResults
                uid={uid}
                id={view.id}
                config={view.config}
                play={view.play}
                onAgain={view.config.kind === 'daily' ? undefined : () => replace(playView(view.config))}
                onDone={back}
              />
            </Page>
          ) : view.name === 'ops' ? (
            <Page key="ops" title="Practice round" onBack={back}>
              <OpsSetup
                uid={uid}
                setup={opsSetup}
                onChange={setOpsSetup}
                onStart={(config) => open(playView(config))}
              />
            </Page>
          ) : view.name === 'tables' ? (
            <Page key="tables" title="Practise tables" onBack={back}>
              <TablesSetup
                uid={uid}
                setup={tablesSetup}
                onChange={setTablesSetup}
                onStart={(config) => open(playView(config))}
              />
            </Page>
          ) : (
            <Page key="learn" title="Read tables" onBack={back}>
              <LearnTables />
            </Page>
          )}
        </FullScreen>
      )}
    </>
  )
}

interface DailyWorkoutProps {
  workouts: readonly Workout[]
  today: string
  onStart: (points: Partial<Record<Op, number>>) => void
}

function DailyWorkout({ workouts, today, onStart }: DailyWorkoutProps) {
  const [choosing, setChoosing] = useState(false)
  const [chosen, setChosen] = useState<Op[] | null>(null)

  const done = new Set(workouts.map((w) => w.id))
  const todays = workouts.find((w) => w.id === today)
  const latest = workouts.reduce<Workout | undefined>((a, b) => (a && a.id > b.id ? a : b), undefined)
  const ops = chosen ?? (latest ? ALL_OPS.filter((op) => op in latest.points) : DEFAULT_DAILY_OPS)
  const points = latestPoints(workouts)
  const days = heatmapDays(today)
  const practised = days.filter((day) => done.has(day)).length

  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {[
          ['Workout streak', currentStreak(done, today)] as const,
          ['Best', longestStreak(done)] as const,
        ].map(([label, count]) => (
          <div key={label} className="rounded-xl bg-well p-4">
            <dt className="text-muted">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{`${count} ${count === 1 ? 'day' : 'days'}`}</dd>
          </div>
        ))}
      </dl>
      {todays ? (
        <p className="mt-4 rounded-xl bg-well p-4">
          <strong>Done for today.</strong>{' '}
          {`${todays.correct} of ${todays.total} right, ${speed(todays).toFixed(1)} a minute. Come back tomorrow.`}
        </p>
      ) : (
        <>
          <Button
            variant="primary"
            className="mt-4 w-full"
            disabled={ops.length === 0}
            onClick={() =>
              onStart(Object.fromEntries(ops.map((op) => [op, points[op] ?? FIRST_POINTS])))
            }
          >
            {`Start today’s ${DAILY_QUESTIONS} questions`}
          </Button>
          <Button variant="quiet" className="mt-1 w-full" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
            Choose skills
          </Button>
          {choosing && (
            <div className="mt-2">
              <Choice label="Skills in the workout" options={ALL_OPS.map((op) => ({ value: op, label: OPS[op].name }))} selected={ops} onChange={setChosen} />
            </div>
          )}
        </>
      )}

      <div className="mt-5 flex justify-between gap-3">
        <h3 className="font-medium">Last 12 weeks</h3>
        <span className="text-sm text-muted">{`${practised} ${practised === 1 ? 'day' : 'days'} done`}</span>
      </div>
      <div
        role="img"
        aria-label={`Workouts done on ${practised} ${practised === 1 ? 'day' : 'days'} in the last 12 weeks`}
        className="mt-2 grid grid-flow-col grid-rows-7 gap-1"
      >
        {days.map((day) => (
          <div
            key={day}
            className={`h-4 rounded-sm ${day > today ? '' : done.has(day) ? 'bg-accent' : 'bg-well'} ${
              day === today ? 'ring-2 ring-control' : ''
            }`}
          />
        ))}
      </div>

      <h3 className="mt-5 font-medium">Your levels</h3>
      <ul className="mt-2 space-y-3">
        {ops.map((op) => {
          const level = levelOf(points[op])
          return (
            <li key={op}>
              <Bar label={OPS[op].name} value={`${level} · ${LEVELS[level - 1]}`} percent={levelPercent(points[op])} />
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm text-muted">
        Get every question of a skill right to move up. Questions get harder with each level.
      </p>
    </>
  )
}

interface FullScreenProps {
  onBack: () => void
  /** The browser closed it without asking first. */
  onClosed: () => void
  children: ReactNode
}

function FullScreen({ onBack, onClosed, children }: FullScreenProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="Practice"
      onCancel={(event) => {
        event.preventDefault()
        onBack()
      }}
      onClose={onClosed}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-page pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-ink"
    >
      {children}
    </dialog>
  )
}

function Page({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-4 pb-8">
        <div className="flex items-center gap-1 py-3">
          <IconButton icon="back" label="Back" onClick={onBack} />
          <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
            {title}
          </h1>
        </div>
        {children}
      </div>
    </div>
  )
}
