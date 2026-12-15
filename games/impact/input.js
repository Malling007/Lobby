import { settings } from './profile.js'
import { actions } from './roster.js'
const keys = new Set(),
  taps = new Set()
let previous = [],
  cached = []
export let activePad = false
export function pads() {
  try {
    return Array.from(navigator.getGamepads?.() || [])
  } catch {
    return []
  }
}
export function clear() {
  keys.clear()
  taps.clear()
}
export function listen(handler) {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab') return
    e.preventDefault()
    if (e.repeat) return
    activePad = false
    keys.add(e.code)
    taps.add(e.code)
    handler(e.code, -1)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', clear)
  return () => {
    cached = pads()
    cached.forEach((pad, i) => {
      if (!pad) {
        previous[i] = []
        return
      }
      const held = pad.buttons.map((b) => b.pressed)
      if (pad.axes[0] < -0.5) held[14] = true
      if (pad.axes[0] > 0.5) held[15] = true
      if (pad.axes[1] < -0.5) held[12] = true
      if (pad.axes[1] > 0.5) held[13] = true
      held.forEach((b, j) => {
        if (b && !previous[i]?.[j]) {
          activePad = true
          handler(j, i)
        }
      })
      previous[i] = held
    })
  }
}
export function read(slots) {
  const frames = slots.map((p, i) => {
    if (p.cpu) return {}
    const frame = {}
    const isPad = p.pad >= 0
    actions.forEach((k, j) => {
      const code = (isPad ? settings.pads : settings.keys)[i][j]
      frame[k] = isPad ? !!previous[p.pad]?.[code] : keys.has(code) || taps.has(code)
    })
    if (isPad && previous[p.pad]?.[12]) frame.jump = true
    return frame
  })
  taps.clear()
  return frames
}
export function keyName(key) {
  if (typeof key === 'number')
    return (
      [
        'A',
        'B',
        'X',
        'Y',
        'LB',
        'RB',
        'LT',
        'RT',
        'View',
        'Start',
        'LS',
        'RS',
        'Up',
        'Down',
        'Left',
        'Right',
      ][key] || 'B' + key
    )
  return key
    .replace(/^(Key|Digit|Arrow)/, '')
    .replace('ShiftLeft', 'L Shift')
    .replace('ShiftRight', 'R Shift')
    .replace('Escape', 'Esc')
}
