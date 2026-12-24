import { useState, type FormEvent } from 'react'
import { deleteItem, saveItem } from '../data/items'
import { useItems } from '../hooks/useItems'
import { formatDateKey } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { MAX_MISTAKES, MAX_MISTAKE_TEXT, reviewSummary, sortMistakes } from '../lib/mistakes'
import { newTaskId } from '../lib/plan'
import { MISTAKE_REASONS, SUBJECTS, type Mistake, type MistakeReason, type Subject } from '../types'
import { useNotify } from './Notifications'
import {
  Button,
  Card,
  DeleteButton,
  ErrorNotice,
  IconButton,
  Loading,
  SelectField,
  TextArea,
  Tick,
} from './ui'

const SHORT_LIST = 10

type Details = Pick<Mistake, 'question' | 'lesson' | 'subject' | 'reason'>

export function Mistakes({ uid, today }: { uid: string; today: string }) {
  const { watchSave } = useNotify()
  const mistakes = useItems<Mistake>(uid, 'mistakes')
  const [subject, setSubject] = useState<Subject | ''>('')
  const [editing, setEditing] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  // Kept between entries, because mistakes from one mock are usually added together.
  const [latest, setLatest] = useState<Pick<Details, 'subject' | 'reason'>>({
    subject: 'Quant',
    reason: 'Concept',
  })
  const all = mistakes.data ?? []
  const list = sortMistakes(all.filter((m) => !subject || m.subject === subject))
  const save = (mistake: Mistake) => watchSave(saveItem(uid, 'mistakes', mistake))

  return (
    <Card title="Mistake notebook">
      {mistakes.loading ? (
        <Loading label="Loading your mistakes" />
      ) : mistakes.error ? (
        <ErrorNotice message={dataErrorMessage(mistakes.error)} onRetry={mistakes.retry} />
      ) : (
        <>
          {all.length === 0 ? (
            <p className="text-muted">
              Save the questions you get wrong and why. Go through them before your next mock, and
              tick each one when you get it right.
            </p>
          ) : (
            <>
              <SelectField
                label="Show"
                value={subject}
                options={[
                  { value: '', label: 'All subjects' },
                  ...SUBJECTS.map((s) => ({ value: s, label: s })),
                ]}
                onChange={(e) => setSubject(e.target.value as Subject | '')}
              />
              <p className="mt-3 font-medium">
                {list.length === 0 ? `No mistakes saved for ${subject}.` : reviewSummary(list)}
              </p>
              <ul className="mt-1">
                {(showAll ? list : list.slice(0, SHORT_LIST)).map((mistake) => (
                  <li key={mistake.id} className="border-b border-line py-3">
                    {editing === mistake.id ? (
                      <MistakeForm
                        initial={mistake}
                        submitLabel="Save"
                        cancelLabel="Cancel"
                        onCancel={() => setEditing(null)}
                        onSubmit={(details) => {
                          save({ ...mistake, ...details })
                          setEditing(null)
                        }}
                      />
                    ) : (
                      <MistakeRow
                        mistake={mistake}
                        onToggle={() => save({ ...mistake, done: !mistake.done })}
                        onEdit={() => setEditing(mistake.id)}
                        onDelete={() => watchSave(deleteItem(uid, 'mistakes', mistake.id))}
                      />
                    )}
                  </li>
                ))}
              </ul>
              {list.length > SHORT_LIST && (
                <Button variant="quiet" className="mt-2 w-full" onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show fewer' : `Show all ${list.length}`}
                </Button>
              )}
            </>
          )}
          {all.length >= MAX_MISTAKES ? (
            <p className="mt-4 text-muted">
              You have {MAX_MISTAKES} mistakes saved. Delete some to add more.
            </p>
          ) : editing?.startsWith('new') ? (
            <div className="mt-4 rounded-xl bg-well p-4">
              <MistakeForm
                key={editing}
                initial={{ question: '', lesson: '', ...latest }}
                submitLabel="Add mistake"
                cancelLabel="Close"
                onCancel={() => setEditing(null)}
                onSubmit={(details) => {
                  const id = newTaskId(Date.now())
                  save({ ...details, id, date: today, done: false })
                  setLatest({ subject: details.subject, reason: details.reason })
                  setEditing(`new/${id}`)
                }}
              />
            </div>
          ) : (
            <Button className="mt-4 w-full" onClick={() => setEditing('new')}>
              Add a mistake
            </Button>
          )}
        </>
      )}
    </Card>
  )
}

interface MistakeRowProps {
  mistake: Mistake
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

function MistakeRow({ mistake, onToggle, onEdit, onDelete }: MistakeRowProps) {
  const { question, lesson, subject, reason, date, done } = mistake
  const name = question.slice(0, 60)
  return (
    <>
      <div className="flex items-start gap-1">
        <Tick checked={done} label={`Got it right: ${name}`} onChange={onToggle} />
        <div className="min-w-0 flex-1 px-1 pt-2">
          <p className={`font-medium break-words whitespace-pre-line ${done ? 'text-muted line-through' : ''}`}>
            {question}
          </p>
          {lesson && <p className="mt-1 break-words whitespace-pre-line">{lesson}</p>}
        </div>
      </div>
      <div className="flex items-center gap-1 pl-13">
        <p className="min-w-0 flex-1 text-sm text-muted">
          {subject} · {reason} · {formatDateKey(date, { day: 'numeric', month: 'short' })}
        </p>
        <IconButton icon="edit" label={`Edit mistake: ${name}`} onClick={onEdit} />
        <DeleteButton label={`Delete mistake: ${name}`} onDelete={onDelete} />
      </div>
    </>
  )
}

interface MistakeFormProps {
  initial: Details
  submitLabel: string
  cancelLabel: string
  onSubmit: (details: Details) => void
  onCancel: () => void
}

function MistakeForm({ initial, submitLabel, cancelLabel, onSubmit, onCancel }: MistakeFormProps) {
  const [question, setQuestion] = useState(initial.question)
  const [lesson, setLesson] = useState(initial.lesson)
  const [subject, setSubject] = useState(initial.subject)
  const [reason, setReason] = useState(initial.reason)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!question.trim()) return setError('Enter the question you got wrong.')
    onSubmit({ question: question.trim(), lesson: lesson.trim(), subject, reason })
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      noValidate
      className="space-y-3"
    >
      <TextArea
        autoFocus
        label="Question"
        value={question}
        maxLength={MAX_MISTAKE_TEXT}
        placeholder="For example, 37.5% as a fraction"
        onChange={(e) => setQuestion(e.target.value)}
      />
      <TextArea
        label="Answer or what to remember (optional)"
        value={lesson}
        maxLength={MAX_MISTAKE_TEXT}
        placeholder="For example, 12.5% is 1/8, so 37.5% is 3/8"
        onChange={(e) => setLesson(e.target.value)}
      />
      <SelectField
        label="Subject"
        value={subject}
        options={SUBJECTS.map((s) => ({ value: s, label: s }))}
        onChange={(e) => setSubject(e.target.value as Subject)}
      />
      <SelectField
        label="Why it went wrong"
        value={reason}
        options={MISTAKE_REASONS.map((r) => ({ value: r, label: r }))}
        onChange={(e) => setReason(e.target.value as MistakeReason)}
      />
      {error && <ErrorNotice message={error} />}
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>{cancelLabel}</Button>
      </div>
    </form>
  )
}
