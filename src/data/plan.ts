import {
  arrayRemove,
  arrayUnion,
  deleteField,
  setDoc,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { isMissingOrRefused } from '../lib/errors'
import type { PlanTask } from '../types'
import { dayRef, type StoredTask } from './days'
import { goalRef, goalTaskPath } from './goals'

/*
 * Each write touches only the tasks it changes, so edits from two devices do not undo
 * each other. A task and its mini goal are always changed in one step.
 */

function putTasks(batch: WriteBatch, uid: string, day: string, tasks: readonly PlanTask[]) {
  const plan: Record<string, StoredTask> = Object.fromEntries(
    tasks.map(({ id, text, subject, minutes, time }) => [id, { text, subject, minutes, time }]),
  )
  batch.set(dayRef(uid, day), { plan }, { merge: true })
}

function takeTask(batch: WriteBatch, uid: string, day: string, taskId: string) {
  batch.set(dayRef(uid, day), { plan: { [taskId]: deleteField() } }, { merge: true })
}

/** Adds tasks to a day. Tasks carried over from yesterday keep any goal they have. */
export function addPlanTasks(
  uid: string,
  day: string,
  tasks: readonly PlanTask[],
  goalId: string | null = null,
): Promise<void> {
  const batch = writeBatch(db)
  putTasks(batch, uid, day, tasks)
  if (goalId) for (const { id } of tasks) batch.update(goalRef(uid, goalId), goalTaskPath(id), false)
  return batch.commit()
}

interface TaskPlace {
  day: string
  goalId: string | null
}

/** Saves an unfinished task, moving it to another day or goal if those changed. */
export function changePlanTask(
  uid: string,
  task: PlanTask,
  from: TaskPlace,
  to: TaskPlace,
): Promise<void> {
  const batch = writeBatch(db)
  if (from.day !== to.day) takeTask(batch, uid, from.day, task.id)
  putTasks(batch, uid, to.day, [task])
  if (from.goalId !== to.goalId) {
    if (from.goalId) batch.update(goalRef(uid, from.goalId), goalTaskPath(task.id), deleteField())
    if (to.goalId) batch.update(goalRef(uid, to.goalId), goalTaskPath(task.id), false)
  }
  return batch.commit()
}

export function deletePlanTask(uid: string, taskId: string, from: TaskPlace): Promise<void> {
  const batch = writeBatch(db)
  takeTask(batch, uid, from.day, taskId)
  if (from.goalId) batch.update(goalRef(uid, from.goalId), goalTaskPath(taskId), deleteField())
  return batch.commit()
}

/** Marks a task done by hand, or takes that back. */
export async function setTaskDone(
  uid: string,
  taskId: string,
  { day, goalId }: TaskPlace,
  done: boolean,
): Promise<void> {
  const doneTaskIds = done ? arrayUnion(taskId) : arrayRemove(taskId)
  const saves = [setDoc(dayRef(uid, day), { doneTaskIds }, { merge: true })]
  // Saved separately: if the mini goal was deleted meanwhile, the task must still change.
  if (goalId) {
    saves.push(
      updateDoc(goalRef(uid, goalId), goalTaskPath(taskId), done).catch((error: unknown) => {
        if (!isMissingOrRefused(error)) throw error
      }),
    )
  }
  await Promise.all(saves)
}

export function savePlanOrder(uid: string, day: string, taskIds: string[]): Promise<void> {
  return setDoc(dayRef(uid, day), { order: taskIds }, { merge: true })
}
