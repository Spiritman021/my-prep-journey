import type { Task } from '../types'

export const MAX_TASKS = 3
export const MAX_TASK_LENGTH = 200

/** Trims, collapses spaces and limits the length of anything the user types. */
export function cleanText(text: string, maxLength: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength).trim()
}

const sameText = (a: string, b: string) =>
  cleanText(a, MAX_TASK_LENGTH).toLowerCase() === cleanText(b, MAX_TASK_LENGTH).toLowerCase()

export function addTask(tasks: readonly Task[], id: string, text: string): Task[] {
  const clean = cleanText(text, MAX_TASK_LENGTH)
  if (!clean || tasks.length >= MAX_TASKS || tasks.some((t) => t.id === id)) return [...tasks]
  return [...tasks, { id, text: clean, done: false }]
}

export function editTask(tasks: readonly Task[], id: string, text: string): Task[] {
  const clean = cleanText(text, MAX_TASK_LENGTH)
  return tasks.map((t) => (t.id === id && clean ? { ...t, text: clean } : t))
}

export function toggleTask(tasks: readonly Task[], id: string): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
}

export function deleteTask(tasks: readonly Task[], id: string): Task[] {
  return tasks.filter((t) => t.id !== id)
}

/** Yesterday's unfinished tasks that are not already on today's list. */
export function carryOverCandidates(yesterday: readonly Task[], today: readonly Task[]): Task[] {
  const candidates: Task[] = []
  for (const task of yesterday) {
    if (task.done) continue
    const exists = [...today, ...candidates].some(
      (t) => t.id === task.id || sameText(t.text, task.text),
    )
    if (!exists) candidates.push(task)
  }
  return candidates
}

/**
 * Copies tasks from yesterday into today. The original id is kept, so repeating the
 * action, even from another device, cannot create a duplicate. Never exceeds MAX_TASKS.
 */
export function carryOver(
  yesterday: readonly Task[],
  today: readonly Task[],
  onlyId?: string,
): Task[] {
  const chosen = carryOverCandidates(yesterday, today).filter((t) => !onlyId || t.id === onlyId)
  const freeSlots = Math.max(0, MAX_TASKS - today.length)
  return [...today, ...chosen.slice(0, freeSlots)]
}
