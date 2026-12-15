import { choreography, motionCel } from './choreography.js'
import { atlas } from './atlas.js'
import { frames } from './frames.js'
import { fighters } from './roster.js'

// Heights and ground anchors are in world units. Timing comes from simulation ticks.
const size = {
  breath: [142, 142, 143, 143, 142, 141, 140, 139, 138, 138, 137, 137, 138, 139, 140, 141],
  drive: [140, 132, 121, 112, 118, 112, 120, 133, 117, 119, 124, 128, 127, 130, 130, 118],
  stride: [116, 112, 110, 111, 113, 116, 117, 118, 116, 112, 110, 111, 113, 116, 117, 118],
  snap: [139, 138, 136, 135, 135, 135, 134, 133, 134, 135, 136, 136, 137, 138, 138, 139],
  cross: [133, 134, 135, 134, 133, 132, 131, 130, 129, 130, 131, 132, 133, 134, 133, 130],
  finish: [129, 124, 121, 124, 130, 136, 141, 145, 141, 137, 134, 132, 133, 134, 137, 139],
  stance: [142, 140, 135, 131, 133, 137, 140, 142, 143, 145, 143, 141, 137, 123, 105, 92],
  run: [119, 116, 112, 112, 114, 118, 123, 120, 117, 112, 112, 115, 117, 122, 123, 121],
  turn: [140, 130, 120, 112, 118, 121, 127, 139, 120, 127, 132, 137, 148, 136, 117, 83],
  jump: [112, 89, 137, 146, 136, 126, 121, 120, 117, 120, 132, 144, 135, 86, 109, 137],
  evade: [105, 93, 91, 94, 134, 119, 99, 112, 120, 98, 93, 101, 96, 103, 114, 122],
  box: [140, 139, 136, 136, 138, 134, 131, 134, 122, 127, 139, 146, 139, 131, 134, 139],
  direction: [135, 124, 119, 118, 107, 124, 150, 163, 105, 79, 71, 68, 85, 75, 92, 100],
  heavy: [138, 134, 132, 130, 131, 132, 132, 135, 136, 132, 125, 120, 112, 119, 131, 140],
  air: [102, 105, 116, 112, 106, 108, 116, 121, 106, 96, 138, 145, 149, 141, 128, 112],
  rush: [109, 108, 116, 122, 121, 122, 124, 131, 100, 125, 143, 162, 165, 148, 137, 124],
  redline: [143, 138, 121, 111, 126, 135, 136, 110, 115, 116, 117, 115, 108, 117, 129, 140],
  react: [141, 139, 137, 133, 139, 126, 113, 116, 137, 145, 139, 119, 124, 105, 100, 114],
  show: [124, 123, 100, 89, 109, 137, 144, 141, 143, 142, 153, 167, 168, 155, 145, 144],
}
const pivot = {
  box: [0.5, 0.44, 0.32, 0.45, 0.5, 0.42, 0.33, 0.43, 0.52, 0.45, 0.4, 0.36, 0.44, 0.51, 0.51, 0.5],
  direction: [0.5, 0.45, 0.4, 0.37, 0.52, 0.5, 0.45, 0.45, 0.5, 0.45, 0.4, 0.4, 0.52, 0.5, 0.5, 0.5],
  heavy: [0.5, 0.5, 0.51, 0.52, 0.53, 0.55, 0.56, 0.58, 0.5, 0.43, 0.36, 0.35, 0.39, 0.45, 0.49, 0.5],
  rush: [0.5, 0.49, 0.45, 0.42, 0.4, 0.37, 0.39, 0.45, 0.5, 0.49, 0.47, 0.44, 0.44, 0.46, 0.49, 0.5],
  redline: [0.5, 0.5, 0.5, 0.5, 0.54, 0.56, 0.58, 0.5, 0.45, 0.36, 0.34, 0.34, 0.41, 0.5, 0.51, 0.5],
  air: [0.5, 0.47, 0.42, 0.37, 0.36, 0.38, 0.43, 0.49],
}
function cel(sheet, i) {
  const rect = atlas[sheet]?.[i]
  if (!rect) return
  if (sheet.includes('-')) {
    const [who, key] = sheet.split('-')
    const char = sets.indexOf(who + '-')
    return motionCel(char, key, i) ?? fighterCel(char, key, i)
  }
  const h = size[sheet][i]
  return { sheet, i, rect, h, w: (h * rect[2]) / rect[3], anchor: pivot[sheet]?.[i] ?? 0.5 }
}
// Each move has a windup, contact and recovery. Repeated entries hold the key pose.
const attacks = {
  side: ['direction', [0, 1, 2], [3, 3, 3], [2, 1, 0]],
  up: ['direction', [4, 5], [6, 7, 7], [7, 6, 5, 0]],
  down: ['direction', [8, 9], [10, 11, 11], [10, 9, 8, 0]],
  low: ['direction', [8, 9, 12], [13, 14, 11, 12, 13], [14, 15, 8, 0]],
  heavy: ['heavy', [0, 1, 2, 3, 4, 5, 6, 7, 8], [9, 9, 10, 11], [12, 12, 13, 13, 14, 15]],
  air: ['air', [0, 1, 2], [3, 4, 4, 5], [6, 7, 0]],
  dive: ['air', [8, 9, 10, 11], [12, 13, 13], [14, 15]],
  special: ['rush', [0, 1, 2, 3], [4, 5, 5, 5], [6, 7, 7, 2, 1]],
  rise: ['rush', [8, 9], [10, 11, 12, 12], [13, 14, 15]],
  impact: ['redline', [0, 1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 10, 11], [12, 12, 13, 14, 15]],
}
const at = (seq, n, d) => seq[Math.min(seq.length - 1, Math.floor((seq.length * Math.max(n, 0)) / d))]
// Shoe centers, measured as a percentage of the cropped drawing. The renderer
// shifts the origin, leaving both the artwork and the simulation geometry intact.
const soles = {
  breath: [83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83],
  drive: [83, 82, 66, 57, 83, 53, 83, 84, 12, 60, 83, 84, 84, 87, 88, 93],
  stride: [84, 63, 60, 44, 19, 7, 82, 84, 84, 48, 32, 7, 12, 10, 85, 84],
  snap: [83, 83, 83, 83, 83, 79, 74, 74, 83, 83, 83, 83, 84, 83, 83, 83],
  cross: [75, 84, 84, 84, 84, 85, 85, 78, 77, 85, 85, 85, 85, 85, 85, 86],
  finish: [84, 84, 84, 84, 84, 85, 83, 80, 85, 85, 85, 85, 85, 85, 85, 85],
}
function plant(sheet, i, offset) {
  const a = cel(sheet, i)
  a.sole = soles[sheet][i] / 100
  a.plant = offset
  a.anchor = a.sole - offset / a.w
  return a
}
const breathTicks = [0, 5, 10, 16, 21, 24, 27, 30, 33, 37, 42, 48, 53, 57, 60, 62]
function guard(n) {
  const i = breathTicks.findLastIndex((t) => t <= n % 64)
  return plant('breath', i, 33)
}
// A pass of each foot lasts 133 world units, matching the engine's step sound.
// Register the face across crops of different widths. Allow a small counter-
// movement during ground contact, then lift the whole drawing on push-off.
const faceX = [66, 58, 56, 61, 62, 62, 76, 73, 69, 66, 66, 63, 55, 73, 78, 66]
const steps = [
  [0, 18, 29, 39, 58, 77, 95, 113],
  [0, 21, 42, 65, 81, 93, 105, 117],
]
const lift = [0, 0, 0, 0, 0, 2, 7, 4, 0, 0, 0, 0, 1, 5, 8, 4]
function sprint(distance) {
  const half = Math.floor(distance / 133) % 2,
    d = distance % 133
  const i = half * 8 + steps[half].findLastIndex((t) => t <= d)
  const a = cel('stride', i)
  a.lift = lift[i]
  const origin = faceX[i] - 17
  const support = (soles.stride[i] * a.w) / 100 - (38 - d)
  const offset = a.lift ? 0 : Math.max(-3, Math.min(3, support - origin))
  a.anchor = (origin + offset) / a.w
  return a
}
// One index per simulation tick. The active phase always begins on the
// authored contact drawing, even when a follow-up cancels the last recovery.
const punches = {
  light: {
    sheet: 'snap',
    wind: [2, 5],
    step: [35, 44],
    active: [6, 7, 7, 8],
    reach: 50,
    end: [9, 10, 11, 11, 12, 13, 14, 15],
  },
  chain: {
    sheet: 'cross',
    wind: [2, 4, 6],
    step: [38, 42, 49],
    active: [7, 8, 9, 10],
    reach: 53,
    end: [11, 11, 12, 12, 13, 13, 14, 14, 13, 13, 12, 12],
  },
  hook: {
    sheet: 'finish',
    wind: [0, 1, 2, 3, 6],
    step: [35, 35, 38, 44, 53],
    active: [7, 7, 7, 8, 9],
    reach: 59,
    end: [9, 10, 10, 11, 11, 12, 12, 13, 13, 13, 14, 14, 14, 15, 15, 15, 15],
  },
}
function punch(p) {
  const { key, frame: f, move: m } = p.attack
  const { sheet, wind, step, active, reach, end } = punches[key]
  if (f < m.start) {
    if (key === 'light' && f === 1 && p.vx * p.face > 2) return plant('drive', 10, 39)
    const t = Math.max(0, f - 1)
    return plant(sheet, wind[t], step[t])
  }
  const n = f - m.start
  if (n < m.active) return plant(sheet, active[n], reach - n * m.travel)
  const t = n - m.active
  const rest = reach - (m.active - 1) * m.travel
  const target = 33 + (rest - 33) * Math.max(0, 1 - (t + 1) / 6)
  return plant(sheet, end[Math.min(t, end.length - 1)], target)
}
export function sample(p, count = 0, preview) {
  if (preview?.sheet && !p.id) return cel(preview.sheet, preview.frame || 0)
  const n = p.elapsed || 0
  if (p.char !== 0) return team(p, n, count) ?? basic(p, n)
  if (count > 63) return cel('show', at([0, 1, 2, 3, 3, 4, 5, 6, 7], 153 - count, 76))
  if (p.stun) {
    const index = { head: 0, body: 4, leg: 8, launch: 12 }[p.reaction] ?? 4
    return cel('react', index + at([0, 1, 1, 2, 2, 3], (p.recoil || 12) - p.stun, p.recoil || 12))
  }
  if (p.attack) {
    const { key, frame: f, move: m, held } = p.attack
    if (punches[key]) return punch(p)
    const [sheet, wind, active, end] = attacks[key]
    if (key === 'heavy' && held && f === m.start - 3) return cel(sheet, at([5, 6, 7, 6], held % 16, 16))
    return cel(
      sheet,
      f < m.start
        ? at(wind, f, m.start)
        : f < m.start + m.active
          ? at(active, f - m.start, m.active)
          : at(end, f - m.start - m.active, m.end),
    )
  }
  switch (p.motion) {
    case 'run':
      if (!p.prev?.left && !p.prev?.right && Math.abs(p.vx) < 8)
        return cel('drive', Math.abs(p.vx) > 5 ? 4 : 5)
      return sprint(p.stride)
    case 'start':
      return cel('drive', [0, 1, 1, 2, 2, 3][Math.min(n, 5)])
    case 'brake':
      return plant(
        'drive',
        [6, 6, 11, 11, 7, 7, 0][Math.min(n, 6)],
        [35, 35, 43, 43, 37, 37, 33][Math.min(n, 6)],
      )
    case 'turn':
      return cel('drive', [15, 14, 13, 13, 12, 12][Math.min(n, 5)])
    case 'hang':
      return cel('turn', p.hang ? 12 : at([13, 14, 15], 8 - p.grip, 8))
    case 'jump':
      return cel('jump', at([2, 3, 4, 5, 6, 7], n, 15))
    case 'apex':
      return cel('jump', at([7, 8, 9], n, 6))
    case 'fall':
      return cel('jump', at([9, 10, 11, 12], n, 15))
    case 'land':
      return cel('jump', at([13, 13, 14, 15], n, 5))
    case 'dash':
      return cel('evade', at([0, 1, 2, 3], n, 9))
    case 'dodge':
      return cel('evade', at([4, 5, 6, 7, 5, 4], n, 15))
    case 'airDodge':
      return cel('evade', at([8, 9, 10, 11], n, 12))
    case 'wall':
      return cel('evade', at([12, 13, 14, 15], n, 8))
    case 'crouch':
      return cel('stance', at([12, 13, 14, 15], n, 7))
    default:
      return guard(n)
  }
}
export function basic(p, n) {
  const a = p.attack
  const i = p.stun
    ? 14
    : a
      ? a.frame < a.move.start
        ? 8
        : a.frame < a.move.start + a.move.active + a.move.end * 0.35
          ? a.move.pose
          : 1
      : p.dodge || p.hang || p.land > 3
        ? 7
        : p.ground < 0
          ? p.vy < 0
            ? 5
            : 6
          : Math.abs(p.vx) > 1.5
            ? [2, 3, 4, 3][Math.floor(p.anim / 50) % 4]
            : p.prev.down || n % 166 < 17
              ? 1
              : 0
  const rect = frames[p.char][i],
    s = fighters[p.char].h / frames[p.char][0][3]
  return {
    sheet: 'pose' + p.char,
    i,
    rect,
    h: rect[3] * s,
    w: rect[2] * s * (p.char === 1 ? 1.23 : 1),
    anchor: [9, 10, 12, 13].includes(i) ? 0.34 : 0.5,
  }
}
export const clips = Object.keys(atlas)
export function celebration(t, char = 0) {
  if (char) return fighterCel(char, 'acting', at([12, 13, 14, 14, 15, 15, 15], t % 124, 124))
  return cel('show', at([8, 9, 10, 11, 12, 12, 12, 13, 14, 15, 15, 15, 15, 15], t % 165, 165))
}

// Existing aerial, special, crouch and reaction sheets.
const sets = ['', 'atlas-', 'nova-', 'koi-']
const scales = {
  ready: [1, 0.986, 0.964, 0.985, 0.94, 0.88, 0.78, 0.74, 0.92, 0.81, 0.8, 0.91, 1.14, 1, 0.91, 0.72],
  sprint: [
    0.91, 0.89, 0.86, 0.88, 0.89, 0.92, 0.94, 0.93, 0.91, 0.89, 0.86, 0.88, 0.89, 0.92, 0.94, 0.93,
  ],
  leap: [0.89, 0.77, 0.96, 1.03, 0.96, 0.91, 0.95, 1, 0.93, 0.77, 0.83, 0.97, 0.94, 0.85, 0.82, 0.89],
  strikes: [1, 0.98, 0.95, 0.96, 0.97, 0.91, 0.88, 0.94, 0.92, 1, 1.12, 1.05, 0.87, 0.71, 0.64, 0.78],
  power: [0.99, 0.96, 0.98, 1, 0.97, 0.93, 0.89, 0.95, 0.92, 0.84, 0.83, 0.88, 1, 0.94, 0.81, 0.71],
  skill: [0.98, 0.97, 0.84, 0.91, 0.95, 0.91, 0.91, 0.95, 0.83, 0.97, 1.08, 1.04, 1, 1.06, 1, 0.94],
  acting: [1, 1, 0.96, 0.94, 1, 0.94, 0.83, 0.87, 0.88, 0.77, 0.73, 0.77, 1, 1.06, 1.12, 1.1],
}
const rows = {
  light: ['strikes', 0],
  chain: ['strikes', 8],
  side: ['strikes', 4],
  up: ['strikes', 8],
  down: ['strikes', 12],
  air: ['power', 8],
  dive: ['power', 12],
  special: ['skill', 0],
  low: ['skill', 4],
  rise: ['skill', 8],
  impact: ['skill', 12],
}
function fighterCel(char, key, i, anchor = 0.5) {
  const sheet = sets[char] + key,
    rect = atlas[sheet]?.[i]
  if (!rect) return
  let scale = scales[key][i]
  if (char === 1) {
    if (key === 'skill' && [2, 14].includes(i)) scale = 0.68
    if (key === 'power' && i >= 12) scale = 0.91
    if (key === 'strikes' && i >= 12) scale = 0.83
  }
  const h = fighters[char].h * scale
  return { sheet, i, rect, h, w: (h * rect[2]) / rect[3], anchor }
}
function team(p, n, count) {
  const frame = (...args) => fighterCel(p.char, ...args)
  if (count > 63) return frame('leap', at([4, 5, 6, 7, 8, 9, 10, 11], 153 - count, 72))
  if (p.stun)
    return frame(
      'acting',
      (p.reaction === 'head' ? 0 : p.reaction === 'body' ? 4 : 8) +
        at([0, 1, 1, 2, 3], (p.recoil || 12) - p.stun, p.recoil || 12),
    )
  const action = choreography(p)
  if (action) return action
  if (p.attack) {
    const { key, frame: f, move: m, held } = p.attack
    const wind = f < m.start,
      active = !wind && f < m.start + m.active
    if (key === 'heavy') {
      const i = wind
        ? held && f === m.start - 3
          ? at([2, 3, 3, 2], held % 16, 16)
          : at([0, 1, 2, 3, 4], f, m.start)
        : active
          ? at([5, 6, 6], f - m.start, m.active)
          : at([7, 7, 0], f - m.start - m.active, m.end)
      return frame('power', i, i === 5 || i === 6 ? 0.35 : 0.5)
    }
    if (!rows[key]) return basic(p, n)
    const [sheet, row] = rows[key]
    const index = wind
      ? at([0, 1], f, m.start)
      : active
        ? 2
        : at([3, 3, 0], f - m.start - m.active, m.end)
    return frame(sheet, row + index, active && m.x > 50 ? 0.35 : 0.5)
  }
  switch (p.motion) {
    case 'run':
      return frame('sprint', Math.floor((p.stride * 16) / (p.char === 1 ? 266 : 218)) % 16)
    case 'start':
    case 'dash':
      return frame('ready', at([8, 9, 10], n, 6))
    case 'brake':
    case 'turn':
      return frame('ready', at([10, 11, 0], n, 6))
    case 'crouch':
    case 'dodge':
      return frame('ready', at([4, 5, 6, 7], n, 7))
    case 'hang':
      return frame('ready', p.hang ? 12 : at([13, 14, 15], 8 - p.grip, 8))
    case 'jump':
    case 'wall':
      return frame('leap', at([1, 2, 3, 4], n, 12))
    case 'apex':
      return frame('leap', 5)
    case 'fall':
      return frame('leap', at([6, 7, 8], n, 14))
    case 'land':
      return frame('leap', at([9, 10, 11], n, 4))
    case 'airDodge':
      return frame('leap', at([12, 13, 14, 15], n, 10))
    default:
      return frame('ready', at([0, 1, 2, 3], n % 48, 48))
  }
}
export const sheetsFor = (players) =>
  clips.filter((k) => players.some((p) => (p.char ? k.startsWith(sets[p.char]) : !k.includes('-'))))
