import { useState, type FormEvent } from 'react'
import { deleteItem, saveItem } from '../data/items'
import { useItems } from '../hooks/useItems'
import { daysBetween } from '../lib/dates'
import { dataErrorMessage } from '../lib/errors'
import { cleanText, newTaskId } from '../lib/plan'
import {
  MAX_OWN_TOPICS,
  MAX_TOPIC_NAME,
  STATUS_LABELS,
  allTopics,
  isOwnTopic,
  revisedCount,
  topicError,
} from '../lib/syllabus'
import { SUBJECTS, type Subject, type Topic, type TopicStatus } from '../types'
import { useNotify } from './Notifications'
import { Bar, Button, Card, DeleteButton, ErrorNotice, Field, Loading } from './ui'

interface SyllabusProps {
  uid: string
  today: string
  examDate: string
}

export function Syllabus({ uid, today, examDate }: SyllabusProps) {
  const { watchSave } = useNotify()
  const saved = useItems<Topic>(uid, 'topics')
  const topics = allTopics(saved.data ?? [])
  const revised = revisedCount(topics)
  const left = topics.length - revised
  const days = daysBetween(today, examDate)
  const canAdd = topics.filter(isOwnTopic).length < MAX_OWN_TOPICS
  const save = (topic: Topic) => watchSave(saveItem(uid, 'topics', topic))

  return (
    <Card title="Syllabus">
      {saved.loading ? (
        <Loading label="Loading your syllabus" />
      ) : saved.error ? (
        <ErrorNotice message={dataErrorMessage(saved.error)} onRetry={saved.retry} />
      ) : (
        <>
          <Bar
            label="Topics revised"
            value={`${revised} of ${topics.length}`}
            percent={(revised / topics.length) * 100}
          />
          <p className="mt-2 text-muted">
            {left === 0
              ? 'Every topic is revised.'
              : `${left} ${left === 1 ? 'topic' : 'topics'} left${
                  days > 0 ? `, ${days} ${days === 1 ? 'day' : 'days'} to your exam` : ''
                }.`}
          </p>
          <div className="mt-4 border-t border-line">
            {SUBJECTS.map((subject) => (
              <SubjectTopics
                key={subject}
                subject={subject}
                topics={topics.filter((t) => t.subject === subject)}
                canAdd={canAdd}
                onSave={save}
                onDelete={(id) => watchSave(deleteItem(uid, 'topics', id))}
              />
            ))}
          </div>
        </>
      )}
    </Card>
  )
}

interface SubjectTopicsProps {
  subject: Subject
  topics: Topic[]
  canAdd: boolean
  onSave: (topic: Topic) => void
  onDelete: (id: string) => void
}

function SubjectTopics({ subject, topics, canAdd, onSave, onDelete }: SubjectTopicsProps) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = topicError(name, topics)
    setError(problem)
    if (problem) return
    onSave({ id: newTaskId(Date.now()), name: cleanText(name, MAX_TOPIC_NAME), subject, status: 'new' })
    setName('')
  }

  return (
    <details className="border-b border-line">
      <summary className="min-h-12 cursor-pointer py-3 font-medium">
        {subject}
        <span className="float-right font-normal text-muted tabular-nums">
          {revisedCount(topics)} of {topics.length}
        </span>
      </summary>
      <ul className="pb-2">
        {topics.map((topic) => (
          <li key={topic.id} className="flex items-center gap-2 py-1">
            <span className="min-w-0 flex-1 break-words">{topic.name}</span>
            {isOwnTopic(topic) && (
              <DeleteButton label={`Delete topic: ${topic.name}`} onDelete={() => onDelete(topic.id)} />
            )}
            <select
              aria-label={`Status of ${topic.name}`}
              value={topic.status}
              onChange={(e) => onSave({ ...topic, status: e.target.value as TopicStatus })}
              className={`min-h-11 w-32 shrink-0 rounded-xl border px-2 ${
                topic.status === 'revised'
                  ? 'border-accent bg-accent text-on-accent'
                  : topic.status === 'learning'
                    ? 'border-accent bg-card text-accent'
                    : 'border-control bg-card text-ink'
              }`}
            >
              {Object.entries(STATUS_LABELS).map(([status, label]) => (
                <option key={status} value={status} className="bg-card text-ink">
                  {label}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {canAdd && (
        <form onSubmit={submit} noValidate className="space-y-3 pb-4">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Field
                label={`Add your own ${subject} topic`}
                value={name}
                maxLength={MAX_TOPIC_NAME}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Button type="submit">Add</Button>
          </div>
          {error && <ErrorNotice message={error} />}
        </form>
      )}
    </details>
  )
}
