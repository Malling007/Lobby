import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import mime from 'mime-types'
import './games.mjs'
import fileHandler from '../games/api/file.mjs'
if (process.loadEnvFile) {
  try {
    process.loadEnvFile('.env.local')
  } catch {}
}
process.env.SUPABASE_URL ??= process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const port = Number(process.env.PORT || 3000)
const root = path.resolve('games')
createServer(async (req, res) => {
  try {
    const resource = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (resource.startsWith('/assets/')) {
      req.query = { path: resource.slice(8) }
      res.status = (code) => {
        res.statusCode = code
        return res
      }
      return await fileHandler(req, res)
    }
    const file = path.resolve(root, '.' + resource)
    if (!file.startsWith(root + '/') || file.includes('/.')) throw Error()
    const target = resource.endsWith('/') ? file + '/index.html' : file
    const data = await readFile(target)
    res.writeHead(200, { 'content-type': mime.lookup(target) || 'application/octet-stream' }).end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port + 1, '127.0.0.1')
const app = spawn('next', ['dev', '--webpack', '-H', 'localhost', '-p', String(port)], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_PUBLIC_GAME_ORIGIN: 'http://127.0.0.1:' + (port + 1) },
})
app.on('exit', (code) => process.exit(code ?? 0))
