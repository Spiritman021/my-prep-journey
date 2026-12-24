import { describe, expect, it } from 'vitest'
import type { Mistake } from '../types'
import { reviewSummary, sortMistakes } from './mistakes'

const mistake = (id: string, reason: Mistake['reason'], done = false): Mistake => ({
  id, question: id, lesson: '', subject: 'Quant', reason, date: '2026-03-10', done,
})

describe('mistakes', () => {
  const list = [mistake('1', 'Guess'), mistake('2', 'Concept', true), mistake('3', 'Concept'), mistake('4', 'Concept')]

  it('puts the ones to review first, newest first', () => {
    expect(sortMistakes(list).map((m) => m.id)).toEqual(['4', '3', '1', '2'])
  })

  it('counts what is left by reason', () => {
    expect(reviewSummary(list)).toBe('3 to review: 2 concept, 1 guess')
    expect(reviewSummary([mistake('2', 'Concept', true)])).toBe('Nothing left to review.')
  })
})
