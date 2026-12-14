export type Game = {
  slug: string
  title: string
  description: string
  controls: string
  categories: string[]
  devices: string[]
  cover: string
  thumbnail: string
  portrait?: string
  video?: string
  ratio: number
  release: string
  version: string
  notes: string
  score: string
  rate: number
  unit: string
  featured: number
  status: string
  bundle?: string
  plays?: number
  patches?: { version: string; notes: string }[]
  runtime?: string
}
export const categories = [
  'Arcade',
  'Racing',
  'Puzzle',
  'Strategy',
  'Action',
  'Sports',
  'Casual',
  'Multiplayer',
]
export const inputs = ['Keyboard', 'Touch', 'Controller', 'Mouse']
export type RecordData = {
  favorite?: boolean
  best?: number
  last?: number
  seconds?: number
  plays?: number
  save?: unknown
}
export type Library = Record<string, RecordData>
export type Profile = {
  id: string
  username: string
  avatar: string
  bio: string
  visible: boolean
  created_at: string
}
export type Rank = { username: string; avatar: string; score: number; rank: number; id: string }
export const better = (g: Game, n: number, old?: number) =>
  old == null || (g.score === 'low' ? n < old : n > old)
export const total = (l: Library) => Object.values(l).reduce((n, r) => n + (r.seconds || 0), 0)
export const elapsed = (s: number) =>
  s >= 3600
    ? Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'
    : s >= 60
      ? Math.floor(s / 60) + ' min'
      : Math.floor(s) + ' sec'
export const recent = (list: Game[], lib: Library) =>
  list.filter((g) => lib[g.slug]?.last).sort((a, b) => lib[b.slug].last! - lib[a.slug].last!)
export const date = (v: string | number) =>
  new Date(v).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const points = (g: Game, n?: number) =>
  n == null ? 'No score yet' : n.toLocaleString('en-US') + g.unit
export const avatars = Array.from({ length: 6 }, (_, i) => '/avatars/' + i + '.svg')
export const cloud = !!(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)
export const origin = process.env.NEXT_PUBLIC_GAME_ORIGIN || 'https://lobby-games-malling007.vercel.app'
