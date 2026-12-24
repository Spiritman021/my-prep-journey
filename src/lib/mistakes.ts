import { MISTAKE_REASONS, type Mistake } from '../types'

export const MAX_MISTAKES = 500
export const MAX_MISTAKE_TEXT = 500

/** Still to review first, then the newest. Ids start with the time they were made. */
export function sortMistakes(mistakes: readonly Mistake[]): Mistake[] {
  return [...mistakes].sort((a, b) => Number(a.done) - Number(b.done) || b.id.localeCompare(a.id))
}

/** For example "3 to review: 2 concept, 1 guess". */
export function reviewSummary(mistakes: readonly Mistake[]): string {
  const open = mistakes.filter((m) => !m.done)
  if (open.length === 0) return 'Nothing left to review.'
  const reasons = MISTAKE_REASONS.flatMap((reason) => {
    const count = open.filter((m) => m.reason === reason).length
    return count === 0 ? [] : `${count} ${reason.toLowerCase()}`
  })
  return `${open.length} to review: ${reasons.join(', ')}`
}
