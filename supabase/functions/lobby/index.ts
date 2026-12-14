import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { avatars } from '../../../lib/model'
import { username } from '../../../lib/validation'
import { check, playerAction, readCatalog } from '../../../lib/player-api'

// Require the Supabase gateway JWT and the Lobby server key. Independently
// verify the player's access token here. Never take user IDs from the caller.
const url = Deno.env.get('SUPABASE_URL')!
const key =
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ||
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const expected = Deno.env.get('LOBBY_KEY_HASH') || 'LOBBY_KEY_HASH_PLACEHOLDER'
const json = Response.json
const fail = (error: string, status = 400) => json({ error }, { status })
async function account(register: boolean, body: Record<string, unknown>) {
  const handle = username.parse(body.username)
  const allowed = check(
    await db.rpc('allow_account_attempt', {
      key_hash: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .parse(body.keyHash),
      registering: register,
    }),
  )
  if (!allowed) return fail('Too many attempts. Try again in 15 minutes.', 429)
  const profile = check(
    await db
      .from('profiles')
      .select('id')
      .ilike('username', handle.replaceAll('_', '\\_'))
      .maybeSingle(),
  )
  if (!register) {
    if (!profile) return fail('Incorrect username or password.', 401)
    const { data, error } = await db.auth.admin.getUserById(profile.id)
    const email = data.user?.email
    if (error || !email?.endsWith('@players.lobby.invalid'))
      return fail('Incorrect username or password.', 401)
    return json({ email })
  }
  if (profile) return fail('That username is taken.', 409)
  const password = z
    .string()
    .min(8)
    .max(128)
    .refine((v) => new TextEncoder().encode(v).length <= 72)
    .parse(body.password)
  const avatar = z.enum(avatars).parse(body.avatar)
  // Use a random, non-deliverable alias. Never confirm a supplied email address.
  const email = crypto.randomUUID() + '@players.lobby.invalid'
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user)
    return fail(
      error?.code === 'weak_password'
        ? 'Choose a stronger password.'
        : 'Could not create account. Please try again.',
    )
  const inserted = await db.from('profiles').insert({ id: data.user.id, username: handle, avatar })
  if (inserted.error) {
    await db.auth.admin.deleteUser(data.user.id)
    return fail(
      inserted.error.code === '23505' ? 'That username is taken.' : 'Could not create profile.',
      409,
    )
  }
  return json({ email })
}
Deno.serve(async (req: Request) => {
  const token = req.headers.get('x-lobby-key')
  if (req.method !== 'POST' || !token || token.length !== 64) return fail('Access denied.', 403)
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== expected) return fail('Access denied.', 403)
  try {
    const { action, body } = await req.json()
    const access = req.headers.get('x-lobby-session')
    let uid: string | null = null
    if (access) {
      const { data, error } = await db.auth.getUser(access)
      if (error || !data.user) return fail('Sign in again.', 401)
      uid = data.user.id
    }
    if (
      !uid &&
      !['catalog', 'register', 'login', 'me', 'view', 'ranks', 'launch', 'start', 'heartbeat'].includes(
        action,
      )
    )
      return fail('Sign in first.', 401)
    if (uid && (action === 'register' || action === 'login'))
      return fail('Sign out before switching accounts.', 409)
    if (action === 'catalog') return json(await readCatalog(db))
    if (action === 'register' || action === 'login') return await account(action === 'register', body)
    const admin =
      uid && (action === 'me' || action === 'role')
        ? !!check(await db.from('admin_roles').select('user_id').eq('user_id', uid).maybeSingle())
        : false
    if (action === 'role') return json(admin)
    return await playerAction(db, action, body, uid, admin, url)
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail('Check your ' + (e.issues[0]?.path.join('.') || 'details') + '.')
    if (e instanceof Error && e.message === 'That name or version is already taken.')
      return fail('That username is taken.', 409)
    return fail('Could not complete the request.', 500)
  }
})
