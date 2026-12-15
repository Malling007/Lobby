import { fighters } from './roster.js'
import { enemies, LEFT, RIGHT, FLOOR } from './engine.js'
function random(g) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
  return g.seed / 4294967296
}
export function decide(g, p) {
  if (p.out || p.respawn) return {}
  const behavior = g.behavior || (g.training ? 'Stand' : 'Fight')
  if (behavior === 'Stand') return {}
  if (behavior === 'Jump') return { jump: g.t % 70 < 30 }
  if (behavior === 'Guard') return { dodge: g.t % 49 === 0 }
  const difficulty = g.rules.level
  if (--p.think > 0)
    return p.think === 1 ? { left: p.bot.left, right: p.bot.right, heavy: p.bot.heavy } : p.bot
  p.think = [17, 11, 7, 5][difficulty] + Math.floor(random(g) * 4)
  const b = {},
    f = fighters[p.char],
    roll = random(g)
  const walk = (dir) => {
    b.right = dir > 0
    b.left = dir < 0
  }
  const enemiesHere = g.players.filter((q) => enemies(g, p, q))
  const dist = (q) => Math.hypot(p.x - q.x, p.y - q.y)
  const q = enemiesHere.sort((a, b) => dist(a) - dist(b))[0]
  p.bot = b
  const outside = p.x < LEFT || p.x > RIGHT
  if (p.stun) {
    walk(800 - p.x)
    if (p.meter === 100 && p.combo > 1) b.impact = true
  } else if (outside || p.y > FLOOR + 4) {
    walk(800 - p.x)
    if (p.vy > 0 && p.y > FLOOR - 95 + 30 * (3 - difficulty) && !p.attack) {
      b.jump = true
      if (!p.airJump) {
        if (p.rise) b.special = true
        else if (p.meter === 100) b.impact = true
        else if (p.airDodge) b.dodge = true
      }
    }
  } else if (q) {
    const dx = q.x - p.x,
      dy = p.y - q.y,
      d = Math.abs(dx)
    const reach = f.moves.side.x + f.moves.side.r - 14
    const edge = q.x < LEFT || q.x > RIGHT
    if (d > reach * 0.61 || p.face !== Math.sign(dx)) walk(dx)
    if (edge && ((dx > 0 && p.x > RIGHT - 64) || (dx < 0 && p.x < LEFT + 64))) walk(0)
    if (p.ground > 0 && dy < -80) b.down = true
    else if (dy > 120 && p.ground >= 0 && d < 390) b.jump = true
    if (p.attack?.move.next && p.chain && d < reach + 30 && roll < 0.45 + difficulty * 0.16) {
      walk(0)
      b.light = true
    } else if (!p.attack && !p.dodge) {
      if (
        q.attack &&
        q.attack.frame < q.attack.move.start &&
        d < reach + 55 &&
        !p.cool &&
        roll < [0.03, 0.22, 0.46, 0.7][difficulty]
      ) {
        b.dodge = true
        walk(-dx)
      } else if (d < reach + 10 && Math.abs(dy) < 116) {
        if (roll < [0.33, 0.16, 0.08, 0.03][difficulty]) walk(-dx)
        else if (p.meter === 100 && roll > 0.44) b.impact = true
        else if (edge || (q.damage > 64 && roll > 0.49) || roll > 0.83) b.heavy = true
        else if (p.chain || roll < 0.48) {
          b.light = true
          if (p.chain || roll < 0.25) walk(0)
        } else b.special = true
      } else if (d < reach + 102 && Math.abs(dy) < 90 && roll > 0.53) b.special = true
      else if (d > 315 && roll < 0.08 * difficulty && !p.cool && p.ground >= 0) b.dodge = true
    }
    if (p.attack?.key === 'heavy' && difficulty > 1 && p.attack.charge < 0.2 && d > reach) b.heavy = true
  }
  return b
}
