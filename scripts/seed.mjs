import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { gameSchema } from '../lib/validation.ts'
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
})
const list = JSON.parse(readFileSync('lib/catalog.json', 'utf8'))
for (const item of list) {
  const doc = gameSchema.parse(item)
  const { data, error } = await db.from('games').select('id').eq('id', doc.slug).maybeSingle()
  if (error) throw error
  if (data) continue
  const result = await db.rpc('store_game', { doc })
  if (result.error) throw result.error
  console.log('Registered', doc.slug)
}
