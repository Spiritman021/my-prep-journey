import { describe, expect, it } from 'vitest'
import type { Task } from '../types'
import { addTask, carryOver, carryOverCandidates, deleteTask, editTask, toggleTask } from './tasks'

const task = (id: string, text = id, done = false): Task => ({ id, text, done })

describe('editing tasks', () => {
  it('adds trimmed text and ignores blanks', () => {
    expect(addTask([], '1', '  Solve   DI set ')).toEqual([task('1', 'Solve DI set')])
    expect(addTask([], '1', '   ')).toEqual([])
  })

  it('never goes past three', () => {
    const full = [task('1'), task('2'), task('3')]
    expect(addTask(full, '4', 'four')).toEqual(full)
  })

  it('edits, toggles and deletes only the chosen task', () => {
    const tasks = [task('1'), task('2')]
    expect(editTask(tasks, '1', 'new')).toEqual([task('1', 'new'), task('2')])
    expect(editTask(tasks, '1', '  ')).toEqual(tasks)
    expect(toggleTask(tasks, '2')).toEqual([task('1'), task('2', '2', true)])
    expect(deleteTask(tasks, '1')).toEqual([task('2')])
  })
})

describe('carry-over', () => {
  it('offers only unfinished tasks', () => {
    expect(carryOverCandidates([task('1'), task('2', 'b', true)], [])).toEqual([task('1')])
  })

  it('does not offer a task already on today, by id or by text', () => {
    const yesterday = [task('1', 'Mock test'), task('2', 'Read RBI circular')]
    const today = [task('1', 'Renamed today'), task('9', ' read rbi  CIRCULAR ')]
    expect(carryOverCandidates(yesterday, today)).toEqual([])
  })

  it('does not offer the same text twice from yesterday', () => {
    expect(carryOverCandidates([task('1', 'Puzzles'), task('2', 'puzzles')], [])).toHaveLength(1)
  })

  it('fills only the free slots', () => {
    const yesterday = [task('1'), task('2'), task('3')]
    expect(carryOver(yesterday, [task('a'), task('b')]).map((t) => t.id)).toEqual(['a', 'b', '1'])
    const full = [task('a'), task('b'), task('c')]
    expect(carryOver(yesterday, full)).toEqual(full)
  })

  it('gives the same result when repeated', () => {
    const yesterday = [task('1'), task('2')]
    const once = carryOver(yesterday, [])
    expect(carryOver(yesterday, once)).toEqual(once)
  })

  it('can carry a single chosen task', () => {
    expect(carryOver([task('1'), task('2')], [], '2')).toEqual([task('2')])
  })
})
