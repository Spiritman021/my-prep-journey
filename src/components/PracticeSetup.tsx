import { useState } from 'react'
import { useRounds } from '../hooks/useRounds'
import { formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import {
  ALL_OPS,
  LEVELS,
  MAX_ALL,
  MAX_TABLE,
  OPS,
  RANGES,
  fastest,
  formatTime,
  newestFirst,
  roundKey,
  speed,
  tableQuestionCount,
  type Limit,
  type Op,
  type Round,
  type RoundConfig,
  type TableAction,
} from '../lib/practice'
import { TrendChart } from './TrendChart'
import { Button, Choice, ErrorNotice, Loading, SelectField } from './ui'

type OpsConfig = Extract<RoundConfig, { kind: 'ops' }>
/** The chosen limit, where "all" stands for every fact of the chosen tables. */
type LimitChoice = 'q10' | 'q20' | 'q30' | 'q50' | 'all' | 't60' | 't120' | 't300'

interface OpsChoices {
  ops: Op[]
  level: number
  limit: LimitChoice
}

interface TablesChoices {
  tables: number[]
  ranges: number[]
  action: TableAction
  limit: LimitChoice
}

export const DEFAULT_OPS_SETUP: OpsChoices = { ops: ['add'], level: 3, limit: 'q10' }
export const DEFAULT_TABLES_SETUP: TablesChoices = {
  tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
  ranges: [1],
  action: 'times',
  limit: 'q20',
}

const LIMITS: { value: LimitChoice; label: string }[] = [
  { value: 'q10', label: '10 questions' },
  { value: 'q20', label: '20 questions' },
  { value: 'q30', label: '30 questions' },
  { value: 'q50', label: '50 questions' },
  { value: 't60', label: '1 minute' },
  { value: 't120', label: '2 minutes' },
  { value: 't300', label: '5 minutes' },
]

const toLimit = (choice: LimitChoice, all = 0): Limit =>
  choice === 'all'
    ? { questions: all }
    : choice.startsWith('t')
      ? { seconds: Number(choice.slice(1)) }
      : { questions: Number(choice.slice(1)) }

interface SetupProps<T> {
  uid: string
  setup: T
  onChange: (setup: T) => void
  onStart: (config: RoundConfig) => void
}

export function OpsSetup({ uid, setup, onChange, onStart }: SetupProps<OpsChoices>) {
  const config: OpsConfig = { kind: 'ops', ops: setup.ops, level: setup.level, limit: toLimit(setup.limit) }
  return (
    <div className="space-y-5">
      <Choice
        label="Skills"
        options={ALL_OPS.map((op) => ({ value: op, label: OPS[op].name }))}
        selected={setup.ops}
        onChange={(ops) => onChange({ ...setup, ops })}
      />
      <Choice
        single
        label="Level"
        options={LEVELS.map((name, i) => ({ value: i + 1, label: name }))}
        selected={[setup.level]}
        onChange={([level = setup.level]) => onChange({ ...setup, level })}
      />
      <Choice
        single
        label="Length"
        options={LIMITS}
        selected={[setup.limit]}
        onChange={([limit = setup.limit]) => onChange({ ...setup, limit })}
      />
      <StartAndProgress
        uid={uid}
        config={config}
        problem={setup.ops.length === 0 ? 'Choose at least one skill.' : null}
        onStart={onStart}
      />
    </div>
  )
}

const SHORT_TABLES = 20
const numbers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ value: i + 1, label: String(i + 1) }))

export function TablesSetup({ uid, setup, onChange, onStart }: SetupProps<TablesChoices>) {
  const [showAll, setShowAll] = useState(() => setup.tables.some((table) => table > SHORT_TABLES))
  const all = tableQuestionCount(setup.tables, setup.ranges)
  const offerAll = all > 0 && all <= MAX_ALL
  const limit = setup.limit === 'all' && !offerAll ? 'q50' : setup.limit
  const config: RoundConfig = {
    kind: 'tables',
    tables: setup.tables,
    ranges: setup.ranges,
    action: setup.action,
    limit: toLimit(limit, all),
  }
  return (
    <div className="space-y-5">
      <div>
        <Choice
          label="Tables"
          options={numbers(showAll ? MAX_TABLE : SHORT_TABLES)}
          selected={setup.tables}
          onChange={(tables) => onChange({ ...setup, tables })}
        />
        <div className="mt-1 flex flex-wrap">
          {!showAll && (
            <Button variant="quiet" onClick={() => setShowAll(true)}>
              {`Show up to ${MAX_TABLE}`}
            </Button>
          )}
          {setup.tables.length > 0 && (
            <Button variant="quiet" onClick={() => onChange({ ...setup, tables: [] })}>
              Clear
            </Button>
          )}
        </div>
      </div>
      <Choice
        label="Multiplied by"
        options={RANGES.map((first) => ({ value: first as number, label: `${first} to ${first + 9}` }))}
        selected={setup.ranges}
        onChange={(ranges) => onChange({ ...setup, ranges })}
      />
      <Choice
        single
        label="Questions"
        options={[
          { value: 'times', label: '× Multiply' },
          { value: 'divide', label: '÷ Divide' },
          { value: 'both', label: 'Both' },
        ]}
        selected={[setup.action]}
        onChange={([action = setup.action]) => onChange({ ...setup, action })}
      />
      <Choice
        single
        label="Length"
        options={offerAll ? [...LIMITS, { value: 'all' as const, label: `All ${all}` }] : LIMITS}
        selected={[limit]}
        onChange={([next = limit]) => onChange({ ...setup, limit: next })}
      />
      <StartAndProgress
        uid={uid}
        config={config}
        problem={
          setup.tables.length === 0
            ? 'Choose at least one table.'
            : setup.ranges.length === 0
              ? 'Choose what to multiply by.'
              : null
        }
        onStart={onStart}
      />
    </div>
  )
}

interface StartAndProgressProps {
  uid: string
  config: Exclude<RoundConfig, { kind: 'daily' }>
  problem: string | null
  onStart: (config: RoundConfig) => void
}

function StartAndProgress({ uid, config, problem, onStart }: StartAndProgressProps) {
  return (
    <>
      <div>
        <Button variant="primary" className="w-full" disabled={problem !== null} onClick={() => onStart(config)}>
          Start
        </Button>
        <p className="mt-2 text-sm text-muted">
          {problem ?? 'Answers are checked as you type, so there is no Enter key.'}
        </p>
      </div>
      {!problem && <Progress uid={uid} exercise={roundKey(config)} />}
    </>
  )
}

const TREND_ROUNDS = 10
const BEST_ROUNDS = 3
const shortDate = (key: string) => formatDateKey(key, { day: 'numeric', month: 'short' })

function Progress({ uid, exercise }: { uid: string; exercise: string }) {
  const rounds = useRounds(uid, exercise)
  if (rounds.loading) return <Loading label="Loading your progress" />
  if (rounds.error) return <ErrorNotice message={dataErrorMessage(rounds.error)} onRetry={rounds.retry} />
  const all = rounds.data ?? []
  if (all.length === 0) {
    return <p className="text-muted">Your speed and best rounds with these settings will appear here.</p>
  }
  const recent = newestFirst(all).slice(0, TREND_ROUNDS)
  const points = [...recent].reverse().map((round) => ({
    id: round.id,
    value: speed(round),
    name: shortDate(round.date),
    text: `${speed(round).toFixed(1)} a minute`,
    date: shortDate(round.date),
  }))
  const top = Math.max(10, Math.ceil(Math.max(...points.map((p) => p.value)) / 10) * 10)
  return (
    <section aria-label="Your progress" className="space-y-5 rounded-2xl border border-line bg-card p-4">
      {points.length > 1 && (
        <TrendChart
          title="Right answers a minute"
          points={points}
          top={top}
          description={`Speed in your last ${points.length} rounds, from ${points[0]?.text} to ${points[points.length - 1]?.text}`}
        />
      )}
      <RoundList title="Best rounds" rounds={fastest(all, BEST_ROUNDS)} />
      {all.length > 1 && <RoundList title="Recent rounds" rounds={recent.slice(0, 5)} />}
      <p className="text-sm text-muted">Speed is right answers a minute, so mistakes slow you down.</p>
    </section>
  )
}

function RoundList({ title, rounds }: { title: string; rounds: readonly Round[] }) {
  return (
    <div>
      <h2 className="font-medium">{title}</h2>
      <ol className="mt-1">
        {rounds.map((round) => (
          <li key={round.id} className="flex justify-between gap-3 border-b border-line py-2 tabular-nums last:border-0">
            <span>
              <strong>{speed(round).toFixed(1)}</strong> a minute
              <span className="block text-sm text-muted">
                {`${round.correct} of ${round.total} right in ${formatTime(round.ms)}`}
              </span>
            </span>
            <span className="text-sm text-muted">{shortDate(round.date)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function LearnTables() {
  const [table, setTable] = useState(2)
  return (
    <>
      <SelectField
        label="Table"
        options={numbers(MAX_TABLE).map(({ value, label }) => ({ value: String(value), label }))}
        value={String(table)}
        onChange={(event) => setTable(Number(event.target.value))}
      />
      <ol className="mt-4 grid grid-flow-col grid-cols-2 grid-rows-10 gap-x-4 rounded-2xl border border-line bg-card p-4 text-lg tabular-nums">
        {numbers(20).map(({ value: n }) => (
          <li key={n} className="border-b border-line py-2 nth-[10n]:border-0">
            {`${table} × ${n} = `}
            <strong>{table * n}</strong>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button disabled={table === 1} onClick={() => setTable(table - 1)}>
          Previous
        </Button>
        <Button disabled={table === MAX_TABLE} onClick={() => setTable(table + 1)}>
          Next
        </Button>
      </div>
    </>
  )
}
