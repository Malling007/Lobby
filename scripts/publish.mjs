import { readFileSync } from 'node:fs'
import { gameSchema } from '../lib/validation.ts'
import { prepare } from '../lib/publish.ts'
import { db, check } from '../lib/server.ts'
const slug = process.argv[2]
const data = JSON.parse(readFileSync('lib/catalog.json', 'utf8')).find((g) => g.slug === slug)
const game = gameSchema.parse(data)
const client = db()
const prev = check(await client.from('games').select('config').eq('id', slug).maybeSingle())?.config
if (prev && prev.version === game.version) throw Error('Increment version before replacing files.')
const path = crypto.randomUUID()
const zip = readFileSync('dist/standalone/' + game.slug + '-' + game.version + '.zip')
check(await client.storage.from('staging').upload(path, zip, { contentType: 'application/zip' }))
const { bundle } = await prepare(path, 'zip')
for (const kind of ['cover', 'thumbnail', 'portrait', 'video']) {
  const src = game[kind]
  if (!src?.startsWith('/art/')) continue
  const key = crypto.randomUUID()
  check(await client.storage.from('staging').upload(key, readFileSync('public' + src)))
  game[kind] = (await prepare(key, kind)).url
}
check(await client.rpc('store_game', { doc: { ...game, bundle } }))
console.log('Saved', game.slug, game.version, game.status)
