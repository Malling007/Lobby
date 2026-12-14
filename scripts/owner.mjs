import { createClient } from '@supabase/supabase-js'
const { LOBBY_OWNER_EMAIL: email, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env
if (!email || !url || !key) throw Error('Set LOBBY_OWNER_EMAIL and the Supabase server credentials.')
const db = createClient(url, key, { auth: { persistSession: false } })
let page = 1,
  owner
while (page) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 100 })
  if (error) throw error
  owner = data.users.find(
    (u) => u.email_confirmed_at && u.email?.toLowerCase() === email.trim().toLowerCase(),
  )
  if (owner) break
  page = data.nextPage
}
if (!owner) throw Error('Sign in and verify the owner email first.')
const { error } = await db.from('admin_roles').upsert({ user_id: owner.id })
if (error) throw error
console.log('Granted admin to the verified owner. Reload Lobby.')
