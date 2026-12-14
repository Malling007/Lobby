import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { avatars, better, type Game, type Library, type Profile } from './model'
import { guest, slug, username } from './validation'
export function check<T>({
  data,
  error,
}: {
  data: T
  error: { message: string; code?: string } | null
}) {
  if (error)
    throw Error(
      error.code === '23505' ? 'That name or version is already taken.' : 'Database operation failed.',
    )
  return data
}

export async function readCatalog(client: SupabaseClient, all = false): Promise<Game[]> {
  const [games, stats] = await Promise.all([
    client
      .from('games')
      .select('config,patch_notes(version,notes,created_at)')
      .in('status', all ? ['published', 'soon', 'draft'] : ['published', 'soon'])
      .order('id'),
    client.from('popularity').select('*'),
  ])
  const counts = new Map(check(stats)?.map((r) => [r.game_id, r.plays]))
  return (check(games) || []).map((r) => ({
    ...r.config,
    plays: counts.get(r.config.slug) || 0,
    patches: r.patch_notes
      .filter((p: { notes: string }) => p.notes)
      .sort((a: { created_at: string }, b: { created_at: string }) =>
        b.created_at.localeCompare(a.created_at),
      ),
  }))
}

async function library(client: SupabaseClient, p: Profile, own: boolean) {
  const lib: Library = {}
  const get = (name: string) => client.from(name).select('*').eq('user_id', p.id)
  const [history, favs, scores, saves, imports, configs] = await Promise.all([
    get('history'),
    get('favorites'),
    get('high_scores'),
    own ? get('game_saves') : null,
    get('guest_history'),
    client.from('games').select('id,config'),
  ])
  const games = new Map(check(configs)?.map((x) => [x.id, x.config]))
  const record = (id: string) => (lib[id] ??= {})
  for (const r of check(history) || [])
    Object.assign(record(r.game_id), {
      seconds: r.seconds,
      plays: r.plays,
      last: Date.parse(r.last_played),
    })
  for (const r of check(favs) || []) record(r.game_id).favorite = true
  for (const r of check(scores) || []) record(r.game_id).best = r.score
  if (saves) for (const r of check(saves) || []) record(r.game_id).save = r.data
  for (const r of check(imports) || []) {
    const row = record(r.game_id)
    row.plays = (row.plays || 0) + r.plays
    row.seconds = (row.seconds || 0) + r.seconds
    row.last = Math.max(row.last || 0, Date.parse(r.last_played) || 0)
    if (own && r.best != null && games.has(r.game_id) && better(games.get(r.game_id), r.best, row.best))
      row.best = r.best
  }
  return lib
}

const json = Response.json
const uuid = z.uuid()
const error = (msg: string, status = 400) => json({ error: msg }, { status })
export const playerActions = [
  'me',
  'developerMode',
  'developerLoad',
  'developerSave',
  'profile',
  'view',
  'import',
  'score',
  'heartbeat',
  'library',
  'launch',
  'ranks',
  'start',
  'avatar',
]
export async function playerAction(
  client: SupabaseClient,
  action: string,
  body: Record<string, unknown>,
  uid: string | null,
  admin: boolean,
  url: string,
) {
  if (action === 'avatar' && uid && typeof body.image === 'string') {
    const image = Uint8Array.from(atob(body.image), (c) => c.charCodeAt(0))
    const bucket = client.storage.from('avatars'),
      name = uid + '/' + crypto.randomUUID() + '.webp'
    check(await bucket.upload(name, image, { contentType: 'image/webp' }))
    return json({ url: bucket.getPublicUrl(name).data.publicUrl })
  }

  // Both server entry points supply the UUID from Supabase Auth.getUser().
  // Admin privileges do not confer developer access.
  const developerRequest = ['developerMode', 'developerLoad', 'developerSave'].includes(action)
  const access =
    uid &&
    (developerRequest || ['me', 'start', 'heartbeat', 'score', 'import', 'library'].includes(action))
      ? check(
          await client
            .from('developer_access')
            .select('enabled,generation')
            .eq('user_id', uid)
            .maybeSingle(),
        )
      : null
  if (developerRequest) {
    if (!uid || !access) return error('Access denied.', 403)
    if (action === 'developerMode') {
      const enabled = z.boolean().parse(body.enabled)
      check(
        await client
          .from('developer_access')
          .update({ enabled })
          .eq('user_id', uid)
          .select('enabled')
          .single(),
      )
      return json(true)
    }
    if (!access.enabled) return error('Access denied.', 403)
    const game = slug.parse(body.slug)
    if (
      !check(
        await client.from('games').select('id').eq('id', game).eq('status', 'published').maybeSingle(),
      )
    )
      return error('Game unavailable.', 404)
    if (action === 'developerLoad') {
      const save = check(
        await client
          .from('developer_saves')
          .select('revision,data,fresh')
          .eq('user_id', uid)
          .eq('game_id', game)
          .maybeSingle(),
      )
      return json({
        generation: access.generation,
        revision: save?.revision ?? null,
        save: save?.data ?? null,
        fresh: save?.fresh ?? false,
      })
    }
    if (body.save === undefined || JSON.stringify(body.save).length > 65536)
      return error('Invalid save.')
    const revision = check(
      await client.rpc('write_developer_save', {
        uid,
        game,
        generation_id: uuid.parse(body.generation),
        expected_revision: uuid.nullable().parse(body.revision),
        payload: body.save,
        new_player: z.boolean().parse(body.fresh),
      }),
    )
    return revision ? json({ revision }) : error('Test save changed. Restart the game.', 409)
  }
  if (
    access?.enabled &&
    (['start', 'score', 'heartbeat', 'import'].includes(action) ||
      (action === 'library' && 'save' in body))
  )
    return error('Normal play is disabled.', 403)

  if (action === 'me') {
    const profile = uid
      ? check(await client.from('profiles').select('*').eq('id', uid).maybeSingle())
      : null
    return json({
      logged: !!uid,
      ...(access && profile ? { developer: access.enabled } : {}),
      profile,
      admin,
      library: profile ? await library(client, profile, true) : {},
    })
  }
  if (action === 'profile' && uid) {
    const data = z
      .object({ username, avatar: z.string(), bio: z.string().max(180), visible: z.boolean() })
      .parse(body)
    if (
      !avatars.includes(data.avatar) &&
      !data.avatar.startsWith(url + '/storage/v1/object/public/avatars/' + uid + '/')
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
    return json({ profile, library: await library(client, profile, profile.id === uid) })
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
          await client.from('guest_history').upsert({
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
    if (action === 'launch' && game.bundle) return json({ bundle: game.bundle })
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

  return error('Sign in first.', 401)
}
