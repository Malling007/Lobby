import { createBrowserClient } from '@supabase/ssr'
import { cloud } from './model'
export const auth = () =>
  cloud
    ? createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      )
    : null
export async function api(action: string, body: object = {}) {
  const res = await fetch('/api/' + action, {
    method: 'POST',
    keepalive: action === 'heartbeat',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('Connection failed. Please retry.')
  const data = await res.json()
  if (!res.ok) throw Error(data.error || 'Unable to complete request.')
  return data
}
export const message = (err: unknown) => (err instanceof Error ? err.message : 'Please try again.')
