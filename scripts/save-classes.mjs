/*
 * Saves a class list from data/ to Firestore, where every signed-in user can read it.
 * It uses the Firebase command-line tool and the account signed in to it, so no key is needed.
 *
 *   npm run save:classes -- saarthi-alpha-2026
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const id = process.argv[2] ?? ''
if (!/^[a-z0-9-]+$/.test(id)) {
  console.error('Add the file name without .json, for example: npm run save:classes -- saarthi-alpha-2026')
  process.exit(1)
}
const { name, subject, classes } = JSON.parse(readFileSync(`data/${id}.json`, 'utf8'))
const tooLong = classes.filter((title) => title.trim() === '' || title.length > 200)
if (tooLong.length > 0) {
  console.error('Class names must have 1 to 200 characters:', tooLong)
  process.exit(1)
}

const project =
  process.env.PROJECT ?? JSON.parse(readFileSync('.firebaserc', 'utf8')).projects.default
const emulator = process.env.FIRESTORE_EMULATOR_HOST

const tools = createRequire(`${execSync('npm root -g').toString().trim()}/firebase-tools/package.json`)
const { Client } = tools('./lib/apiv2')
if (!emulator) {
  const { selectAccount, setActiveAccount } = tools('./lib/auth')
  const account = selectAccount(undefined, process.cwd())
  if (!account) {
    console.error('Sign in first: firebase login')
    process.exit(1)
  }
  const options = { project }
  setActiveAccount(options, account)
  await tools('./lib/requireAuth').requireAuth(options)
}

const client = new Client({
  auth: !emulator,
  apiVersion: 'v1',
  urlPrefix: emulator ? `http://${emulator}` : 'https://firestore.googleapis.com',
})
await client.request({
  method: 'PATCH',
  path: `/projects/${project}/databases/(default)/documents/courses/${id}`,
  headers: emulator ? { Authorization: 'Bearer owner' } : {},
  body: {
    fields: {
      name: { stringValue: name },
      subject: { stringValue: subject },
      classes: { arrayValue: { values: classes.map((title) => ({ stringValue: title })) } },
    },
  },
})
console.log(`Saved ${classes.length} classes to ${project}: ${name}`)
