import { layouts, padLayout, fighters } from './roster.js'
const sdk = window.Lobby
export const settings = {
  music: 40,
  sfx: 70,
  quality: 2,
  effects: 2,
  flashes: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  keys: structuredClone(layouts),
  pads: layouts.map(() => padLayout.slice()),
}
const blank = () => ({ matches: 0, wins: 0, losses: 0, knockouts: 0, damage: 0, seconds: 0, xp: 0 })
export const profile = {
  version: 1,
  total: blank(),
  roster: fighters.map(blank),
  title: 0,
  effect: 0,
  victory: 0,
}
export let user = '',
  developer = null
const localKey = 'impact.v1'
let adapter,
  paused = false
export async function connect() {
  let data
  try {
    adapter = await sdk?.init()
    developer = await sdk?.getDeveloperSettings?.()
    const [account, save] = await Promise.all([sdk?.getUser(), sdk?.loadProgress()])
    user = String(account?.username || '').slice(0, 20)
    data = sdk ? save : JSON.parse(localStorage.getItem(localKey))
  } catch {
    return
  }
  if (data?.version !== 1 || !Array.isArray(data.roster) || data.roster.length !== 4) return
  for (const k of Object.keys(blank())) {
    for (const [dest, src] of [
      [profile.total, data.total],
      ...profile.roster.map((p, i) => [p, data.roster[i]]),
    ])
      if (Number.isSafeInteger(src?.[k]) && src[k] >= 0) dest[k] = src[k]
  }
  for (const k of ['title', 'effect', 'victory']) if ([0, 1, 2].includes(data[k])) profile[k] = data[k]
  for (const k of ['music', 'sfx', 'effects', 'quality'])
    if (
      Number.isInteger(data.settings?.[k]) &&
      data.settings[k] >= 0 &&
      data.settings[k] <= (k === 'quality' || k === 'effects' ? 2 : 100)
    )
      settings[k] = data.settings[k]
  if (typeof data.settings?.flashes === 'boolean') settings.flashes = data.settings.flashes
  if (typeof data.settings?.shake === 'boolean') settings.shake = data.settings.shake
  for (const k of ['keys', 'pads']) {
    const rows = data.settings?.[k]
    if (
      Array.isArray(rows) &&
      rows.length === 4 &&
      rows.every(
        (row) =>
          Array.isArray(row) &&
          row.length === 10 &&
          row.every((x) =>
            k === 'keys'
              ? typeof x === 'string' && /^[a-z0-9]+$/i.test(x)
              : Number.isInteger(x) && x >= 0 && x <= 31,
          ),
      )
    )
      settings[k] = rows
  }
}
export async function save() {
  const data = { ...profile, settings }
  if (sdk) return sdk.saveProgress(data)
  try {
    localStorage.setItem(localKey, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export const level = (xp) => 1 + Math.floor(xp / 300)
export const unlocked = (tier, dev) => dev?.all || level(profile.total.xp) > tier
export function record(g) {
  const p = g.players[0]
  if (g.training || p.cpu) return 0
  const win = g.winners.includes(0) && !g.draw
  const xp = 30 + p.ko * 20 + Math.floor(p.dealt * 0.1) + (win ? 50 : 0)
  for (const stats of [profile.total, profile.roster[p.char]]) {
    stats.matches++
    stats.wins += Number(win)
    stats.losses += Number(!win && !g.draw)
    stats.knockouts += p.ko
    stats.damage += p.dealt
    stats.seconds += Math.round(g.t / 60)
    stats.xp += xp
  }
  save()
  return xp
}
export const tracking = {
  start() {
    paused = false
    return sdk?.startGame()
  },
  pause(value) {
    paused = value
    return sdk?.setPlayingState(!value)
  },
  end() {
    // The CrazyGames bridge already sends gameplayStop on pause.
    if (paused && adapter === 'crazygames') return
    return sdk?.endGame()
  },
}
