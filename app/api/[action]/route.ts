import { z } from 'zod'
import sharp from 'sharp'
import { cloud, avatars } from '../../../lib/model'
import { db, catalog, library, identity, check, bundlePath } from '../../../lib/server'
import { gameSchema, slug, username, guest } from '../../../lib/validation'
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
    const { uid, admin } = await identity()
    const client = db()
    if (action === 'avatar') {
      if (!uid || req.headers.get('x-lobby') !== 'avatar') return error('Sign in first.', 401)
      const data = Buffer.from(await req.arrayBuffer())
      if (data.length > 3000000) return error('File too large.')
      const image = await sharp(data, { limitInputPixels: 22000000 })
        .rotate()
        .resize(256, 256)
        .webp()
        .toBuffer()
      const bucket = client.storage.from('avatars'),
        name = uid + '/' + crypto.randomUUID() + '.webp'
      check(await bucket.upload(name, image, { contentType: 'image/webp' }))
      return json({ url: bucket.getPublicUrl(name).data.publicUrl })
    }
    if (!req.headers.get('content-type')?.startsWith('application/json')) return error('Expected JSON.')
    const body = await req.json()
    if (action === 'me') {
      const profile = uid
        ? check(await client.from('profiles').select('*').eq('id', uid).maybeSingle())
        : null
      return json({
        logged: !!uid,
        profile,
        admin,
        library: profile ? await library(profile, true) : {},
      })
    }
    if (action === 'profile' && uid) {
      const data = z
        .object({ username, avatar: z.string(), bio: z.string().max(180), visible: z.boolean() })
        .parse(body)
      if (
        !avatars.includes(data.avatar) &&
        !data.avatar.startsWith(
          process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1/object/public/avatars/' + uid + '/',
        )
      )
        return error('Invalid avatar.')
      return json(
        check(
          await client
            .from('profiles')
            .upsert({ id: uid, ...data })
            .select()
            .single(),
        ),
      )
    }
    if (action === 'view') {
      const handle = username.parse(body.username)
      const profile = check(
        await client
          .from('profiles')
          .select('*')
          .ilike('username', handle.replaceAll('_', '\\_'))
          .maybeSingle(),
      )
      if (!profile || (!profile.visible && profile.id !== uid))
        return error('This profile is unavailable.', 404)
      return json({ profile, library: await library(profile, profile.id === uid) })
    }
    if (action === 'import' && uid) {
      const records = guest.parse(body.library)
      if (Object.keys(records).length > 500) return error('Too many games.')
      const games = check(await client.from('games').select('id')) || []
      for (const { id } of games) {
        const r = records[id]
        if (!r) continue
        const key = { user_id: uid, game_id: id }
        if (r.favorite) check(await client.from('favorites').upsert(key))
        if (r.save !== undefined)
          check(
            await client.from('game_saves').upsert({ ...key, data: r.save }, { ignoreDuplicates: true }),
          )
        if (r.last)
          check(
            await client
              .from('guest_history')
              .upsert({
                ...key,
                last_played: new Date(Math.min(Date.now(), r.last)).toISOString(),
                seconds: Math.floor(r.seconds || 0),
                plays: r.plays || 0,
                best: r.best ?? null,
              }),
          )
      }
      return json(true)
    }
    if (action === 'score' && uid) {
      const result = await client.rpc('record_score', {
        sid: uuid.parse(body.id),
        uid,
        n: z.number().int().nonnegative().parse(body.score),
      })
      if (result.error) return error('Score could not be verified.')
      return json({ best: result.data })
    }
    if (action === 'heartbeat') {
      check(
        await client.rpc('tick', {
          sid: uuid.parse(body.id),
          uid,
          playing: z.boolean().parse(body.active),
          finish: z.boolean().parse(body.end),
        }),
      )
      return json(true)
    }
    if (['library', 'launch', 'ranks', 'start'].includes(action)) {
      const game_id = slug.parse(body.slug)
      const game = check(
        await client
          .from('games')
          .select('config')
          .eq('id', game_id)
          .eq('status', 'published')
          .maybeSingle(),
      )?.config
      if (!game) return error('Game unavailable.', 404)
      if (action === 'launch' && game.bundle) return json({ path: bundlePath(game.bundle) })
      if (action === 'start') {
        const visitor = uuid.parse(body.visitor)
        const ongoing = await client
          .from('play_sessions')
          .select('id', { count: 'exact', head: true })
          .eq(uid ? 'user_id' : 'visitor', uid || visitor)
          .gte('started', new Date(Date.now() - 60000).toISOString())
        if ((ongoing.count || 0) > 35) return error('Too many launches.', 429)
        return json(
          check(
            await client
              .from('play_sessions')
              .insert({
                game_id,
                user_id: uid,
                device: z.enum(['desktop', 'touch']).parse(body.device),
                visitor,
              })
              .select('id')
              .single(),
          ),
        )
      }
      if (action === 'ranks') {
        if (game.score === 'none') return json([])
        const query = client.from('ranking').select('*').eq('game_id', game_id).order('rank')
        return json(check(await (uid ? query.or('rank.lte.10,id.eq.' + uid) : query.limit(10))))
      }
      if (action === 'library' && uid) {
        const key = { user_id: uid, game_id }
        if (typeof body.favorite === 'boolean')
          check(
            await (body.favorite
              ? client.from('favorites').upsert(key)
              : client.from('favorites').delete().match(key)),
          )
        if ('save' in body) check(await client.from('game_saves').upsert({ ...key, data: body.save }))
        return json(true)
      }
    }
    if (!admin || !uid) return error('Access denied.', 403)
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
