import { useRounds } from '../hooks/useRounds'
import { LEVELS, OPS, formatTime, levelOf, nextPoints, rightCount, roundKey, speed, type Op, type RoundConfig } from '../lib/practice'
import type { FinishedPlay } from './PracticePlay'
import { Button } from './ui'

interface PracticeResultsProps {
  uid: string
  id: string
  config: RoundConfig
  play: FinishedPlay
  onAgain?: () => void
  onDone: () => void
}

export function PracticeResults({ uid, id, config, play, onAgain, onDone }: PracticeResultsProps) {
  const { answered, ms } = play
  const correct = rightCount(answered)
  const pace = speed({ correct, ms })
  return (
    <>
      {answered.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card p-4">No questions answered, so nothing was saved.</p>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-3xl font-bold tabular-nums">{`${correct} of ${answered.length} right`}</p>
          <p className="mt-1 text-muted tabular-nums">
            {`${Math.round((correct / answered.length) * 100)}% at the first try, in ${formatTime(ms)}. Speed: ${pace.toFixed(1)} right a minute.`}
          </p>
          {config.kind === 'daily' ? (
            <LevelChanges before={config.points} play={play} />
          ) : (
            <Comparison uid={uid} id={id} exercise={roundKey(config)} pace={pace} />
          )}
        </div>
      )}
      <div className="mt-4 flex gap-3">
        {onAgain && (
          <Button variant="primary" className="flex-1" onClick={onAgain}>
            Play again
          </Button>
        )}
        <Button className="flex-1" onClick={onDone}>
          Done
        </Button>
      </div>
      {answered.length > 0 && (
        <>
          <h2 className="mt-6 font-medium">Your answers</h2>
          <ol className="mt-2 rounded-2xl border border-line bg-card px-4 tabular-nums">
            {answered.map(({ text, answer, wrong }, i) => (
              <li key={i} className="flex justify-between gap-3 border-b border-line py-2.5 last:border-0">
                <span>
                  {text} → <strong>{answer}</strong>
                </span>
                <span className={wrong === null ? 'text-muted' : 'text-danger'}>
                  {wrong === null ? 'Right' : `You put ${wrong}`}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}

function Comparison({ uid, id, exercise, pace }: { uid: string; id: string; exercise: string; pace: number }) {
  const rounds = useRounds(uid, exercise)
  const others = (rounds.data ?? []).filter((round) => round.id !== id)
  if (others.length === 0) return null
  const best = Math.max(...others.map(speed))
  return (
    <p className="mt-3 font-medium">
      {pace > best ? `New best! Your best before was ${best.toFixed(1)}.` : `Your best is ${best.toFixed(1)}.`}
    </p>
  )
}

function LevelChanges({ before, play }: { before: Partial<Record<Op, number>>; play: FinishedPlay }) {
  const after = nextPoints(before, play.questions, play.answered)
  const changed = (Object.keys(before) as Op[]).filter((op) => levelOf(before[op]) !== levelOf(after[op]))
  if (changed.length === 0) return null
  return (
    <ul className="mt-3 font-medium">
      {changed.map((op) => {
        const level = levelOf(after[op])
        return (
          <li key={op}>{`${OPS[op].name}: ${level > levelOf(before[op]) ? 'up' : 'down'} to level ${level}, ${LEVELS[level - 1]}`}</li>
        )
      })}
    </ul>
  )
}
