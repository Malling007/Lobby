import { zipSync, strToU8 } from 'fflate'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { unpack } from '../lib/archive.ts'
import { gameSchema } from '../lib/validation.ts'
const target = process.argv[2] || 'standalone'
if (!['standalone', 'crazygames', 'lobby'].includes(target))
  throw Error('Choose lobby, standalone or crazygames.')
const out = 'dist/' + target
mkdirSync(out, { recursive: true })
for (const data of JSON.parse(readFileSync('lib/catalog.json', 'utf8'))) {
  const game = gameSchema.parse(data)
  const dir = 'games/' + game.slug + '/'
  const files = {}
  function collect(folder) {
    for (const f of readdirSync(dir + folder, { withFileTypes: true })) {
      if (f.name.startsWith('.') || f.name === 'node_modules') continue
      const name = folder + f.name
      if (f.isDirectory()) collect(name + '/')
      else if (f.isFile()) files[name] = readFileSync(dir + name)
    }
  }
  collect('')
  if (target !== 'lobby') {
    delete files['developer.js']
    if (files['lobby.js']) {
      const bridge = files['lobby.js'].toString()
      if (bridge.includes('registerDeveloperControls') && !bridge.includes('const lobbyBuild = true'))
        throw Error('Update the Lobby SDK before exporting ' + game.slug)
      files['lobby.js'] = strToU8(bridge.replace('const lobbyBuild = true', 'const lobbyBuild = false'))
    }
  }
  if (target === 'crazygames') {
    const html = files['index.html'].toString()
    if (!html.includes('src="lobby.js"')) throw Error('Add the adapter before exporting ' + game.slug)
    files['index.html'] = strToU8(
      html.replace(
        '<script src="lobby.js"',
        '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><script src="lobby.js"',
      ),
    )
  }
  const archive = Buffer.from(zipSync(files))
  await unpack(archive)
  const path = out + '/' + game.slug + '-' + game.version + '.zip'
  writeFileSync(path, archive)
  console.log(path, archive.length + ' bytes')
}
