import { readdirSync, existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import sharp from 'sharp'
const games = []
copyFileSync('sdk/lobby.js', 'starter/lobby.js')
for (const slug of readdirSync('games')) {
  const dir = 'games/' + slug + '/'
  if (!existsSync(dir + 'game.json')) continue
  const game = JSON.parse(readFileSync(dir + 'game.json', 'utf8'))
  if (slug !== game.slug || (game.runtime !== 'arcade' && !existsSync(dir + 'index.html')))
    throw Error('Invalid game folder ' + slug)
  if (game.runtime === 'arcade' || existsSync(dir + 'lobby.js'))
    copyFileSync('sdk/lobby.js', dir + 'lobby.js')
  games.push(game)
  if (game.runtime === 'arcade') {
    for (const f of ['runtime.js', 'index.html']) copyFileSync('sdk/' + f, dir + f)
    copyFileSync('public/art/' + slug + '.webp', dir + 'cover.webp')
    await sharp(dir + 'cover.webp')
      .resize(800, 450, { position: 'centre' })
      .webp({ quality: 86 })
      .toFile('public/art/' + slug + '-card.webp')
  }
}
writeFileSync('lib/catalog.json', JSON.stringify(games, null, 2) + '\n')
