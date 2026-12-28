/*
 * Copies class notes from a folder of web pages into src/notes/<list>/, without the fonts and
 * styles that every page repeats. Those are in src/assets/ and src/notes.css.
 * File names must start like "Class 5 Notes" or "Class 14-17 Notes".
 *
 *   npm run import:notes -- saarthi-alpha-2026 "/path/to/the/folder"
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [id = '', folder] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(id) || !folder) {
  console.error('Usage: npm run import:notes -- saarthi-alpha-2026 "/path/to/the/folder"')
  process.exit(1)
}
const target = `src/notes/${id}`
mkdirSync(target, { recursive: true })
for (const file of readdirSync(folder).filter((name) => name.endsWith('.html'))) {
  const [, first, last] = /^Class (\d+)(?:-(\d+))? Notes/.exec(file) ?? []
  const sheet = /<main class="sheet">[\s\S]*<\/main>/.exec(readFileSync(join(folder, file), 'utf8'))?.[0]
  if (!first || !sheet) {
    console.error(`Skipped, not a class notes page: ${file}`)
    process.exitCode = 1
    continue
  }
  const name = `class-${last ? `${first}-${last}` : first}.html`
  writeFileSync(join(target, name), `${sheet}\n`)
  console.log(`${name}  from  ${file}`)
}
