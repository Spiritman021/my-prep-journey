/** Notes for one class, or for a few classes in a row. */
export interface ClassNotes {
  /** Class numbers as shown in the list, so the first class is 1. */
  first: number
  last: number
  /** Fetches the page as HTML. Each one is a separate file, so the app itself stays small. */
  load: () => Promise<string>
}

/** Reads the class numbers from names like `class-5.html` and `class-14-17.html`. */
export function classRange(path: string): { first: number; last: number } | null {
  const [, first, last = first] = /\/class-(\d+)(?:-(\d+))?\.html$/.exec(path) ?? []
  return first === undefined ? null : { first: Number(first), last: Number(last) }
}

const files = import.meta.glob<string>('../notes/*/*.html', { query: '?raw', import: 'default' })

const allNotes = Object.entries(files).flatMap(([path, load]) => {
  const range = classRange(path)
  return range ? [{ courseId: path.split('/').at(-2), ...range, load }] : []
})

export function notesFor(courseId: string, classNumber: number): ClassNotes | undefined {
  return allNotes.find(
    (notes) => notes.courseId === courseId && notes.first <= classNumber && classNumber <= notes.last,
  )
}
