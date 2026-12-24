import { describe, expect, it } from 'vitest'
import type { Topic } from '../types'
import { MAX_TOPIC_NAME, allTopics, commonTopics, isOwnTopic, revisedCount, topicError } from './syllabus'

const own: Topic = { id: 'mine', name: 'Simple graphs', subject: 'Quant', status: 'learning' }

describe('syllabus', () => {
  it('has unique ids that Firestore and the rules accept', () => {
    expect(new Set(commonTopics.map((t) => t.id)).size).toBe(commonTopics.length)
    for (const { id, name } of commonTopics) {
      expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
      expect(name.length).toBeLessThanOrEqual(MAX_TOPIC_NAME)
    }
  })

  it('combines saved statuses with the common topics', () => {
    const saved: Topic = { ...commonTopics[0]!, status: 'revised' }
    const topics = allTopics([own, saved])
    expect(topics).toHaveLength(commonTopics.length + 1)
    expect(topics[0]?.status).toBe('revised')
    expect(topics.at(-1)).toEqual(own)
    expect(revisedCount(topics)).toBe(1)
    expect(topics.filter(isOwnTopic)).toEqual([own])
  })

  it('refuses empty and repeated topics', () => {
    expect(topicError('  ', [own])).not.toBeNull()
    expect(topicError(' simple  GRAPHS', [own])).not.toBeNull()
    expect(topicError('Surds', [own])).toBeNull()
  })
})
