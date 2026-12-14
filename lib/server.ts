import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createHmac } from 'node:crypto'
import { readCatalog } from './player-api'
export { check } from './player-api'
import seed from './catalog.json'
import { cloud, type Game } from './model'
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

export const useEdge = !!process.env.LOBBY_EDGE_KEY
export async function edge(action: string, body: object, authenticated = false) {
  const access = authenticated
    ? (await (await session()).auth.getSession()).data.session?.access_token
    : null
  if (authenticated && !access) throw Error('Sign in again.')
  const result = await fetch(url + '/functions/v1/lobby', {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + process.env.SUPABASE_ANON_JWT!,
      ...(access ? { 'x-lobby-session': access } : {}),
      'Content-Type': 'application/json',
      'x-lobby-key': process.env.LOBBY_EDGE_KEY!,
    },
    body: JSON.stringify({ action, body }),
  })
  if (!result.headers.get('content-type')?.includes('application/json') || result.status >= 500)
    throw Error('Account service unavailable.')
  return result
}
export async function identity(checkAdmin = true) {
  const {
    data: { user },
  } = await (await session()).auth.getUser()
  if (!user) return { uid: null, admin: false }
  if (!checkAdmin) return { uid: user.id, admin: false }
  if (useEdge) {
    const role = await edge('role', {}, true)
    return { uid: user.id, admin: role.ok && (await role.json()) === true }
  }
  const role = await db().from('admin_roles').select('user_id').eq('user_id', user.id).maybeSingle()
  return { uid: user.id, admin: !!role.data }
}
export async function catalog(all = false): Promise<Game[]> {
  const local = seed.filter((game) => all || game.status !== 'draft')
  if (!cloud) return local
  if (!useEdge || all) return readCatalog(db(), all)
  try {
    const result = await edge('catalog', {})
    if (result.ok) return await result.json()
  } catch {
    /* Keep the bundled games playable during a database outage. */
  }
  return local
}
// The layout and a direct game visit can share one catalog read per request.
export const publicCatalog = cache(() => catalog())

export function bundlePath(bundle: string) {
  const until = Date.now() + 21600000
  const token = createHmac('sha256', process.env.BUNDLE_SIGNING_SECRET!)
    .update(bundle + '/' + until)
    .digest('hex')
  return '/assets/' + bundle + '/' + until + '/' + token + '/index.html'
}
