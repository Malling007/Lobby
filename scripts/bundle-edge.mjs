import { build } from 'esbuild'
import { createHash } from 'node:crypto'
if (!/^[0-9a-f]{64}$/.test(process.env.LOBBY_EDGE_KEY || '')) throw Error('Set LOBBY_EDGE_KEY first.')
const result = await build({
  entryPoints: ['supabase/functions/lobby/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  external: ['@supabase/supabase-js', 'zod'],
  define: {
    'process.env.NEXT_PUBLIC_SUPABASE_URL': 'undefined',
    'process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY': 'undefined',
    'process.env.NEXT_PUBLIC_GAME_ORIGIN': 'undefined',
  },
})
const digest = createHash('sha256').update(process.env.LOBBY_EDGE_KEY).digest('hex')
process.stdout.write(
  result.outputFiles[0].text
    .replace('LOBBY_KEY_HASH_PLACEHOLDER', digest)
    .replaceAll('"@supabase/supabase-js"', '"npm:@supabase/supabase-js@2.120.0"')
    .replaceAll('"zod"', '"npm:zod@4.6.7"'),
)
