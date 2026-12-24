import { useState, type FormEvent } from 'react'
import { deleteItem, saveItem } from '../data/items'
import { useItems } from '../hooks/useItems'
import { formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import {
  MAX_MARKS,
  MAX_MOCKS,
  MAX_MOCK_NAME,
  MAX_QUESTIONS,
  RECENT_MOCKS,
  accuracy,
  mockError,
  scorePercent,
  sectionAccuracy,
  sortMocks,
  totalMarks,
  usualMarks,
} from '../lib/mocks'
import { cleanText, newTaskId } from '../lib/plan'
import { SUBJECTS, type MockTest, type Subject } from '../types'
import { useNotify } from './Notifications'
import { TrendChart } from './TrendChart'
import { Bar, Button, Card, DeleteButton, ErrorNotice, Field, IconButton, Loading } from './ui'

const TREND_MOCKS = 10
const SHORT_LIST = 5
const shortDate = (key: string) => formatDateKey(key, { day: 'numeric', month: 'short' })

/** Score of each test as a percentage. The list below it has every number. */
function ScoreTrend({ mocks }: { mocks: readonly MockTest[] }) {
  const points = mocks.map((mock) => ({
    id: mock.id,
    value: scorePercent(mock),
    name: `${mock.name}, ${shortDate(mock.date)}`,
    text: `${scorePercent(mock)}%`,
    date: shortDate(mock.date),
  }))
  const [first, last] = [points[0], points[points.length - 1]]
  return (
    <TrendChart
      title="Score trend"
      points={points}
      top={100}
      unit="%"
      description={`Scores from ${points.length} mock tests, from ${first?.text} on ${first?.date} to ${last?.text} on ${last?.date}`}
    />
  )
}

export function MockTests({ uid, today }: { uid: string; today: string }) {
  const { watchSave } = useNotify()
  const mocks = useItems<MockTest>(uid, 'mocks')
  const [editing, setEditing] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const list = sortMocks(mocks.data ?? [])
  const sections = sectionAccuracy(list)
  const weakest = sections.length > 1 ? sections[0] : undefined
  const recentCount = Math.min(RECENT_MOCKS, list.length)

  const save = (mock: MockTest) => {
    watchSave(saveItem(uid, 'mocks', mock))
    setEditing(null)
  }

  return (
    <Card title="Mock tests">
      {mocks.loading ? (
        <Loading label="Loading your mock tests" />
      ) : mocks.error ? (
        <ErrorNotice message={dataErrorMessage(mocks.error)} onRetry={mocks.retry} />
      ) : (
        <>
          {list.length === 0 && (
            <p className="text-muted">
              Add each mock test you take to see your score trend, accuracy and weakest section.
            </p>
          )}
          {list.length > 1 && <ScoreTrend mocks={list.slice(0, TREND_MOCKS).reverse()} />}
          {sections.length > 0 && (
            <div className="mt-5">
              <h3 className="font-medium">
                Accuracy in your {recentCount === 1 ? 'latest mock' : `last ${recentCount} mocks`}
              </h3>
              <ul className="mt-2 space-y-3">
                {sections.map(({ subject, percent }) => (
                  <li key={subject}>
                    <Bar label={subject} value={`${percent}%`} percent={percent} />
                  </li>
                ))}
              </ul>
              {weakest && (
                <p className="mt-3">
                  Least accurate: <strong>{weakest.subject}</strong>
                </p>
              )}
            </div>
          )}
          {list.length > 0 && (
            <ul className="mt-5 border-t border-line">
              {(showAll ? list : list.slice(0, SHORT_LIST)).map((mock) => (
                <li key={mock.id} className="border-b border-line py-3">
                  {editing === mock.id ? (
                    <MockForm
                      initial={mock}
                      today={today}
                      submitLabel="Save"
                      onCancel={() => setEditing(null)}
                      onSubmit={(details) => save({ ...details, id: mock.id })}
                    />
                  ) : (
                    <MockRow
                      mock={mock}
                      onEdit={() => setEditing(mock.id)}
                      onDelete={() => watchSave(deleteItem(uid, 'mocks', mock.id))}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          {list.length > SHORT_LIST && (
            <Button variant="quiet" className="mt-2 w-full" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show fewer' : `Show all ${list.length}`}
            </Button>
          )}
          {editing === 'new' ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <MockForm
                today={today}
                submitLabel="Add mock"
                onCancel={() => setEditing(null)}
                onSubmit={(details) => save({ ...details, id: newTaskId(Date.now()) })}
              />
            </div>
          ) : list.length < MAX_MOCKS ? (
            <Button className="mt-4 w-full" onClick={() => setEditing('new')}>
              Add a mock test
            </Button>
          ) : (
            <p className="mt-4 text-muted">You have {MAX_MOCKS} mocks. Delete one to add another.</p>
          )}
        </>
      )}
    </Card>
  )
}

function MockRow({ mock, onEdit, onDelete }: { mock: MockTest; onEdit: () => void; onDelete: () => void }) {
  const sections = SUBJECTS.flatMap((subject) => {
    const score = mock.sections[subject]
    return score ? [{ subject, ...score }] : []
  })
  const overall = accuracy(sections)
  return (
    <>
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{mock.name}</p>
          <p className="text-sm text-muted">
            {formatDateKey(mock.date, { day: 'numeric', month: 'short', year: 'numeric' })}
            {overall !== null && ` · ${overall}% accuracy`}
          </p>
        </div>
        <p className="text-right tabular-nums">
          <strong>
            {totalMarks(mock)}/{mock.outOf}
          </strong>
          <span className="block text-sm text-muted">{scorePercent(mock)}%</span>
        </p>
        <IconButton icon="edit" label={`Edit mock: ${mock.name}`} onClick={onEdit} />
        <DeleteButton label={`Delete mock: ${mock.name}`} onDelete={onDelete} />
      </div>
      <ul className="mt-1 text-sm text-muted">
        {sections.map(({ subject, correct, wrong, marks }) => (
          <li key={subject}>
            {subject}: {marks} marks, {correct} correct, {wrong} wrong
          </li>
        ))}
      </ul>
    </>
  )
}

interface SectionText {
  correct: string
  wrong: string
  marks: string
}

const EMPTY_SECTION: SectionText = { correct: '', wrong: '', marks: '' }
const count = (text: string) => (text.trim() === '' ? 0 : Number(text))

interface MockFormProps {
  initial?: MockTest
  today: string
  submitLabel: string
  onSubmit: (mock: Omit<MockTest, 'id'>) => void
  onCancel: () => void
}

function MockForm({ initial, today, submitLabel, onSubmit, onCancel }: MockFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [date, setDate] = useState(initial?.date ?? today)
  const [outOf, setOutOf] = useState(String(initial?.outOf ?? 100))
  const [sections, setSections] = useState<Partial<Record<Subject, SectionText>>>(() =>
    Object.fromEntries(
      Object.entries(initial?.sections ?? {}).map(([subject, s]) => [
        subject,
        { correct: String(s.correct), wrong: String(s.wrong), marks: String(s.marks) },
      ]),
    ),
  )
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const mock: Omit<MockTest, 'id'> = {
      name: cleanText(name, MAX_MOCK_NAME),
      date,
      outOf: count(outOf),
      sections: Object.fromEntries(
        Object.entries(sections)
          .filter(([, s]) => s.correct.trim() || s.wrong.trim() || s.marks.trim())
          .map(([subject, s]) => {
            const correct = count(s.correct)
            const wrong = count(s.wrong)
            const marks = s.marks.trim() === '' ? usualMarks(correct, wrong) : Number(s.marks)
            return [subject, { correct, wrong, marks }]
          }),
      ),
    }
    const problem = mockError(mock, today)
    setError(problem)
    if (!problem) onSubmit(mock)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      noValidate
      className="space-y-3"
    >
      <Field
        autoFocus
        label="Mock test"
        value={name}
        maxLength={MAX_MOCK_NAME}
        placeholder="For example, IBPS PO Prelims 1"
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date taken" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        <Field
          label="Total marks"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_MARKS}
          value={outOf}
          onChange={(e) => setOutOf(e.target.value)}
        />
      </div>
      <p className="text-sm text-muted">
        Leave a section empty if it was not in this mock. If you leave Marks empty, they are worked
        out as 1 per correct answer, minus ¼ per wrong one.
      </p>
      {SUBJECTS.map((subject) => {
        const section = sections[subject] ?? EMPTY_SECTION
        const change = (part: Partial<SectionText>) =>
          setSections({ ...sections, [subject]: { ...section, ...part } })
        const auto = usualMarks(count(section.correct), count(section.wrong))
        return (
          <fieldset key={subject} className="border-t border-line pt-3">
            <legend className="float-left mb-1 w-full font-semibold">{subject}</legend>
            <div className="clear-both grid grid-cols-3 gap-2">
              <Field
                label="Correct"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_QUESTIONS}
                value={section.correct}
                onChange={(e) => change({ correct: e.target.value })}
              />
              <Field
                label="Wrong"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_QUESTIONS}
                value={section.wrong}
                onChange={(e) => change({ wrong: e.target.value })}
              />
              <Field
                label="Marks"
                type="number"
                step="any"
                value={section.marks}
                placeholder={section.correct || section.wrong ? String(auto) : ''}
                onChange={(e) => change({ marks: e.target.value })}
              />
            </div>
          </fieldset>
        )
      })}
      {error && <ErrorNotice message={error} />}
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
