import { useState, type FormEvent } from 'react'
import { isValidDateKey } from '../lib/dates'
import { cleanText } from '../lib/tasks'
import type { ExamDetails } from '../types'
import { Button, ErrorNotice, Field } from './ui'

interface ExamFormProps {
  initial: ExamDetails
  submitLabel: string
  onSubmit: (details: ExamDetails) => void
  onCancel?: () => void
}

export function ExamForm({ initial, submitLabel, onSubmit, onCancel }: ExamFormProps) {
  const [examName, setExamName] = useState(initial.examName)
  const [examDate, setExamDate] = useState(initial.examDate)
  const [goalHours, setGoalHours] = useState(String(initial.dailyGoalMinutes / 60))
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const name = cleanText(examName, 60)
    const dailyGoalMinutes = Math.round(Number(goalHours) * 60)
    if (!name) return setError('Enter the name of your exam.')
    if (!isValidDateKey(examDate)) return setError('Choose your exam date.')
    if (!(dailyGoalMinutes >= 30 && dailyGoalMinutes <= 960)) {
      return setError('Set a daily goal between 0.5 and 16 hours.')
    }
    onSubmit({ examName: name, examDate, dailyGoalMinutes })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field
        label="Exam name"
        value={examName}
        maxLength={60}
        placeholder="For example, IBPS PO Prelims"
        autoComplete="off"
        onChange={(e) => setExamName(e.target.value)}
      />
      <Field
        label="Exam date"
        type="date"
        value={examDate}
        max="2099-12-31"
        onChange={(e) => setExamDate(e.target.value)}
      />
      <Field
        label="Daily study goal (hours)"
        type="number"
        inputMode="decimal"
        min={0.5}
        max={16}
        step={0.5}
        value={goalHours}
        onChange={(e) => setGoalHours(e.target.value)}
      />
      {error && <ErrorNotice message={error} />}
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel}
        </Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  )
}
