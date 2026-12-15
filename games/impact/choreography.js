import { atlas } from './atlas.js'

// One shared tick clock, separate pose lengths, shoe positions and step arcs.
// Heights are in arena units. Pivots and sole centers are percentages of each crop.
const profiles = [
  null,
  {
    name: 'atlas',
    foot: 45,
    period: 96,
    height: {
      breath: [174, 174, 175, 175, 174, 172, 170, 168, 166, 165, 165, 166, 167, 169, 171, 173],
      drive: [174, 167, 154, 144, 148, 150, 155, 163, 145, 147, 153, 158, 161, 167, 165, 148],
      stride: [158, 153, 150, 151, 154, 157, 159, 158, 156, 152, 150, 150, 154, 157, 160, 163],
      snap: [174, 172, 169, 166, 164, 162, 161, 160, 159, 160, 162, 164, 166, 168, 170, 172],
      cross: [173, 170, 166, 163, 160, 158, 156, 154, 154, 156, 159, 161, 163, 166, 169, 172],
      finish: [172, 166, 160, 154, 150, 156, 169, 192, 194, 190, 183, 177, 170, 167, 169, 172],
    },
    drive: [49, 50, 54, 59, 58, 49, 51, 53, 58, 57, 61, 53, 51, 48, 47, 47],
    stride: [54, 51, 50, 51, 53, 52, 52, 52, 52, 51, 51, 50, 51, 49, 47, 49],
    lift: [0, 0, 0, 0, 2, 4, 5, 2, 0, 0, 0, 0, 2, 4, 4, 1],
    soles: {
      breath: [75, 74, 74, 74, 74, 74, 74, 74, 73, 74, 73, 74, 74, 74, 74, 74],
      snap: [75, 75, 75, 75, 76, 75, 71, 72, 71, 75, 76, 76, 76, 75, 76, 75],
      cross: [76, 76, 76, 77, 77, 78, 75, 71, 70, 77, 78, 78, 77, 77, 77, 77],
      finish: [72, 76, 75, 75, 74, 72, 70, 67, 72, 74, 74, 76, 76, 75, 75, 75],
    },
    reach: [61, 65, 57],
  },
  {
    name: 'nova',
    foot: 35,
    period: 80,
    height: {
      breath: [153, 154, 155, 156, 156, 155, 154, 153, 152, 151, 150, 149, 149, 150, 151, 152],
      drive: [153, 146, 136, 124, 128, 124, 135, 147, 128, 127, 136, 139, 145, 148, 145, 130],
      stride: [139, 133, 130, 129, 132, 137, 142, 140, 135, 131, 129, 132, 136, 138, 142, 144],
      snap: [152, 149, 147, 143, 141, 140, 139, 138, 138, 139, 140, 142, 145, 147, 149, 151],
      cross: [150, 148, 146, 144, 141, 139, 139, 141, 143, 145, 146, 147, 148, 149, 151, 152],
      finish: [152, 151, 149, 146, 143, 141, 138, 136, 135, 137, 139, 141, 144, 147, 150, 152],
    },
    drive: [53, 56, 60, 62, 62, 51, 46, 49, 57, 53, 53, 51, 53, 47, 45, 39],
    stride: [59, 48, 47, 50, 59, 56, 41, 45, 52, 53, 53, 57, 60, 58, 60, 57],
    lift: [0, 0, 0, 2, 6, 9, 10, 5, 0, 0, 0, 2, 6, 10, 9, 4],
    soles: {
      breath: Array(16).fill(83),
      snap: [83, 82, 82, 82, 83, 83, 79, 76, 75, 80, 84, 84, 84, 83, 83, 83],
      cross: [84, 84, 84, 84, 84, 85, 85, 78, 74, 80, 85, 85, 85, 85, 85, 84],
      finish: [83, 83, 83, 83, 83, 80, 77, 76, 71, 76, 85, 85, 85, 83, 84, 83],
    },
    reach: [47, 50, 49],
  },
  {
    name: 'koi',
    foot: 34,
    period: 56,
    height: {
      breath: [135, 136, 137, 138, 138, 137, 136, 134, 132, 131, 130, 129, 129, 130, 132, 133],
      drive: [135, 129, 118, 107, 112, 109, 113, 124, 111, 113, 117, 127, 124, 130, 128, 112],
      stride: [112, 108, 105, 106, 108, 111, 113, 112, 111, 107, 104, 105, 108, 111, 113, 114],
      snap: [135, 134, 132, 129, 127, 125, 124, 123, 123, 124, 126, 128, 129, 131, 133, 135],
      cross: [132, 129, 127, 126, 128, 131, 136, 142, 143, 142, 139, 136, 133, 132, 133, 134],
      finish: [135, 134, 131, 129, 130, 132, 134, 135, 136, 134, 132, 127, 124, 127, 131, 134],
    },
    drive: [56, 61, 61, 61, 59, 57, 60, 54, 59, 58, 57, 57, 61, 49, 47, 40],
    stride: [54, 59, 59, 58, 60, 58, 53, 51, 55, 58, 59, 57, 60, 55, 51, 52],
    lift: [0, 0, 0, 1, 3, 7, 9, 4, 0, 0, 0, 1, 4, 7, 8, 4],
    soles: {
      breath: [86, 86, 86, 86, 86, 86, 86, 86, 86, 85, 86, 86, 86, 86, 86, 86],
      snap: [86, 85, 86, 86, 82, 76, 74, 73, 73, 77, 80, 85, 86, 86, 86, 86],
      cross: [85, 86, 86, 86, 86, 87, 87, 81, 86, 85, 86, 86, 87, 86, 86, 86],
      finish: [85, 82, 62, 57, 53, 52, 39, 34, 34, 37, 42, 48, 43, 77, 86, 86],
    },
    reach: [46, 42, 30],
  },
]
const still = [0, 5, 11, 17, 22, 25, 28, 31, 34, 38, 43, 48, 52, 55, 58, 61]
const phases = { light: 'snap', chain: 'cross', upper: 'finish', burst: 'finish', roundhouse: 'finish' }
const windups = {
  3: [2, 6],
  4: [1, 4, 6],
  5: [1, 3, 5, 6],
  6: [0, 2, 3, 5, 6],
  7: [0, 1, 3, 4, 5, 6],
  8: [0, 1, 2, 3, 4, 5, 6],
}
const holds = { 4: [7, 8, 8, 9], 5: [7, 7, 8, 8, 9], 6: [7, 7, 8, 8, 9, 9], 7: [7, 7, 8, 8, 8, 9, 9] }
const recover = [10, 10, 11, 11, 11, 12, 12, 13, 13, 14, 14, 15]
export function motionCel(char, key, i, plant) {
  const model = profiles[char]
  if (!model.height[key]) return
  const sheet = model.name + '-' + key,
    rect = atlas[sheet]?.[i]
  if (!rect) return
  const h = model.height[key][i],
    w = (h * rect[2]) / rect[3]
  const sole = model.soles[key]?.[i] / 100
  const anchor = plant == null ? (model[key]?.[i] ?? 50) / 100 : sole - plant / w
  return {
    sheet,
    i,
    rect,
    w,
    h,
    anchor,
    plant,
    sole: Number.isFinite(sole) ? sole : undefined,
    lift: key === 'stride' ? model.lift[i] : 0,
  }
}
function strike(p, model) {
  const { key, frame: f, move: m } = p.attack
  const sheet = phases[key]
  if (!sheet) return
  const reach = model.reach[['snap', 'cross', 'finish'].indexOf(sheet)]
  if (f < m.start) {
    // Carry momentum from a released run through the first anticipation drawing.
    if (key === 'light' && f === 1 && p.face * p.vx > 2) return motionCel(p.char, 'drive', 10)
    const frame = windups[m.start][Math.max(0, f - 1)]
    const amount = (f / m.start) ** 2
    return motionCel(p.char, sheet, frame, model.foot + (reach - model.foot) * amount)
  }
  const n = f - m.start
  if (n < m.active) return motionCel(p.char, sheet, holds[m.active][n], reach - n * m.travel)
  const t = n - m.active
  const frame = recover[Math.min(recover.length - 1, Math.floor((t * recover.length) / m.end))]
  const remaining = 1 - Math.min(1, (t + 1) / Math.ceil(m.end * 0.64))
  const plant = model.foot + (reach - (m.active - 1) * m.travel - model.foot) * remaining ** 2
  return motionCel(p.char, sheet, frame, plant)
}
export function choreography(p) {
  const model = profiles[p.char],
    n = p.elapsed || 0
  if (p.attack) return strike(p, model)
  const drive = (i) => motionCel(p.char, 'drive', i)
  switch (p.motion) {
    case 'idle': {
      const i = still.findLastIndex((t) => t <= ((n % model.period) * 64) / model.period)
      return motionCel(p.char, 'breath', i, model.foot)
    }
    case 'start':
      return drive([0, 1, 1, 2, 2, 3][Math.min(5, n)])
    case 'dash':
      return drive([2, 3, 8, 8, 8, 8, 9, 9][Math.min(7, n)])
    case 'turn':
      return drive([15, 14, 14, 13, 13, 12][Math.min(5, n)])
    case 'brake':
      return drive([6, 6, 11, 11, 7, 7, 0][Math.min(6, n)])
    case 'run': {
      if (!p.prev.left && !p.prev.right) return drive(Math.abs(p.vx) > 4 ? 4 : 5)
      const phase = (p.stride % 266) / 266
      return motionCel(p.char, 'stride', Math.floor(phase * 16))
    }
  }
}
