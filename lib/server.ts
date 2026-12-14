import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createHmac } from 'node:crypto'
import seed from './catalog.json'
import { cloud, type Game, type Library, type Profile, better } from './model'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const db = () =>
  createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
export async function session() {
  const jar = await cookies()
  return createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values) jar.set(name, value, options)
        } catch {
          /* Server components cannot refresh cookies. */
        }
      },
    },
  })
}
export async function identity() {
  const {
    data: { user },
  } = await (await session()).auth.getUser()
  if (!user) return { uid: null, admin: false }
  const role = await db().from('admin_roles').select('user_id').eq('user_id', user.id).maybeSingle()
  return { uid: user.id, admin: !!role.data }
}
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
export async function catalog(all = false): Promise<Game[]> {
  if (!cloud) return seed.filter((game) => all || game.status !== 'draft')
  const client = db()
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
export function bundlePath(bundle: string) {
  const until = Date.now() + 21600000
  const token = createHmac('sha256', process.env.BUNDLE_SIGNING_SECRET!)
    .update(bundle + '/' + until)
    .digest('hex')
  return '/assets/' + bundle + '/' + until + '/' + token + '/index.html'
}
export async function library(p: Profile, own: boolean) {
  const client = db(),
    lib: Library = {}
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
