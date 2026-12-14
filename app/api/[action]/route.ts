import { z } from 'zod'
import { playerAction, playerActions } from '../../../lib/player-api'
import { createHmac } from 'node:crypto'
import sharp from 'sharp'
import { cloud } from '../../../lib/model'
import { db, catalog, identity, check, bundlePath, useEdge, edge, session } from '../../../lib/server'
import { gameSchema, slug, username } from '../../../lib/validation'
import { prepare } from '../../../lib/publish'
import seed from '../../../lib/catalog.json'
export const maxDuration = 300
const json = Response.json
const error = (msg: string, status = 400) => json({ error: msg }, { status })
const uuid = z.uuid()
export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  if (!cloud) return error('Cloud services are offline.', 503)
  if (req.headers.get('origin') !== new URL(req.url).origin) return error('Invalid request.', 403)
  const { action } = await params
  try {
    const isPlayer = playerActions.includes(action)
    const { uid, admin } = await identity(!isPlayer || (!useEdge && action === 'me'))
    let body
    if (action === 'avatar') {
      if (!uid || req.headers.get('x-lobby') !== 'avatar') return error('Sign in first.', 401)
      const data = Buffer.from(await req.arrayBuffer())
      if (data.length > 3000000) return error('File too large.')
      const image = await sharp(data, { limitInputPixels: 22000000 })
        .rotate()
        .resize(256, 256)
        .webp()
        .toBuffer()

      body = { image: image.toString('base64') }
    } else {
      if (!req.headers.get('content-type')?.startsWith('application/json'))
        return error('Expected JSON.')
      body = await req.json()
    }
    if (useEdge && (action === 'register' || action === 'login')) {
      if (uid) return error('Sign out before switching accounts.', 409)
      const ip = req.headers.get('x-real-ip') || 'localhost'
      const keyHash = createHmac('sha256', process.env.LOBBY_EDGE_KEY!).update(ip).digest('hex')
      const result = await edge(action, {
        username: body.username,
        password: action === 'register' ? body.password : undefined,
        avatar: body.avatar,
        keyHash,
      })
      if (!result.ok) return json(await result.json(), { status: result.status })
      const { email } = await result.json()
      const password = z.string().min(8).max(128).parse(body.password)
      const { error: authError } = await (await session()).auth.signInWithPassword({ email, password })
      if (authError)
        return error(
          action === 'register'
            ? 'Account created. Sign in to continue.'
            : 'Incorrect username or password.',
          401,
        )
      return json(true)
    }
    if (isPlayer) {
      const result = useEdge
        ? await edge(action, body, !!uid)
        : await playerAction(db(), action, body, uid, admin, process.env.NEXT_PUBLIC_SUPABASE_URL!)
      const data = await result.json()
      if (action === 'launch' && result.ok && data.bundle)
        return json({ path: bundlePath(uuid.parse(data.bundle)) })
      return json(data, { status: result.status })
    }
    if (!admin || !uid) return error('Access denied.', 403)
    const client = db()
    switch (action) {
      case 'admin': {
        const [games, users, scores, stats, history, versions] = await Promise.all([
          catalog(true),
          client.from('profiles').select('*'),
          client.from('ranking').select('*').order('rank'),
          client.from('overview').select('*').single(),
          client.from('history').select('*'),
          client.from('game_versions').select('config').order('created_at', { ascending: false }),
        ])
        return json({
          games,
          users: check(users),
          scores: check(scores),
          stats: check(stats),
          history: check(history),
          versions: check(versions)?.map((v) => v.config),
        })
      }
      case 'ticket': {
        const path = uid + '/' + crypto.randomUUID()
        return json(check(await client.storage.from('staging').createSignedUploadUrl(path)))
      }
      case 'prepare': {
        const key = z.string().parse(body.path)
        if (!key.startsWith(uid + '/') || !uuid.safeParse(key.slice(uid.length + 1)).success)
          return error('Invalid upload.')
        return json(
          await prepare(
            key,
            z.enum(['zip', 'thumbnail', 'cover', 'portrait', 'video']).parse(body.kind),
          ),
        )
      }
      case 'preview':
        return json({ path: bundlePath(uuid.parse(body.bundle)) })
      case 'publish': {
        const doc = gameSchema.parse(body.game)
        if (doc.status === 'published' && !doc.bundle && !seed.some((g) => g.slug === doc.slug))
          return error('Upload a game ZIP before publishing.')
        const saved = await client.rpc('store_game', { doc })
        if (saved.error)
          return error(
            saved.error.message.includes('new version')
              ? 'Change the version number before uploading new files.'
              : 'Could not save this game.',
          )
        return json(true)
      }
      case 'delete':
        check(await client.from('games').delete().eq('id', slug.parse(body.slug)))
        return json(true)
      case 'rename':
        check(
          await client
            .from('profiles')
            .update({ username: username.parse(body.username) })
            .eq('id', uuid.parse(body.id)),
        )
        return json(true)
      case 'remove':
        check(
          await client
            .from('high_scores')
            .delete()
            .match({ game_id: slug.parse(body.slug), user_id: uuid.parse(body.id) }),
        )
        return json(true)
      default:
        return error('Unknown action.', 404)
    }
  } catch (e) {
    if (e instanceof z.ZodError)
      return error('Check ' + (e.issues[0]?.path.join('.') || 'required fields') + '.')
    return error(
      e instanceof Error && e.message.length < 110 && !e.message.includes('http')
        ? e.message
        : 'Could not complete the request.',
    )
  }
}
