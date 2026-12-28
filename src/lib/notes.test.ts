import { describe, expect, it } from 'vitest'
import { classRange, notesFor } from './notes'

const ALPHA = 'saarthi-alpha-2026'

describe('class notes', () => {
  it('reads class numbers from file names', () => {
    expect(classRange('../notes/x/class-5.html')).toEqual({ first: 5, last: 5 })
    expect(classRange('../notes/x/class-14-17.html')).toEqual({ first: 14, last: 17 })
    expect(classRange('../notes/x/other.html')).toBeNull()
  })

  it('finds the notes that cover a class', async () => {
    expect(notesFor(ALPHA, 16)).toMatchObject({ first: 14, last: 17 })
    expect(notesFor(ALPHA, 1)).toMatchObject({ first: 1, last: 1 })
    expect(notesFor(ALPHA, 7)).toBeUndefined()
    expect(notesFor('another-list', 1)).toBeUndefined()
    expect(await notesFor(ALPHA, 1)?.load()).toContain('Financial Inclusion')
  })
})
