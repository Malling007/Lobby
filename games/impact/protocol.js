import { actions } from './roster.js'
import { tick } from './engine.js'
const keys = actions.slice(0, 9)
export const encode = (frame) => keys.reduce((bits, k, i) => bits + (frame[k] ? 1 << i : 0), 0)
export function decode(bits) {
  const frame = {}
  keys.forEach((k, i) => (frame[k] = !!(bits & (1 << i))))
  return frame
}
// Apply unacknowledged local commands over the last confirmed state.
// An authoritative update discards the entire speculative branch.
export function predict(base, id, pending, inputs) {
  if (!pending.length || base.over) return base
  const copy = structuredClone(base)
  for (const [, mask] of pending.slice(0, 8)) {
    const frames = inputs.map(decode)
    frames[id] = decode(mask)
    tick(copy, frames)
    if (copy.over) return base
  }
  return copy
}
