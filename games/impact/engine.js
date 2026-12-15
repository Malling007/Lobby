import { fighters } from './roster.js'
import { decide } from './cpu.js'
export const LEFT = 190,
  RIGHT = 1410,
  FLOOR = 560
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const toward = (x, target, step) => x + clamp(target - x, -step, step)
export function platforms(stage, t) {
  const p = [{ x: 800, y: FLOOR, w: 1220 }]
  const add = (x, y, w) => p.push({ x, y, w })
  if (stage === 0) {
    add(420, 369, 256)
    add(1180, 369, 256)
  }
  if (stage === 1) {
    add(445, 400, 225)
    add(800, 235, 260)
    add(1155, 400, 225)
  }
  if (stage === 2) {
    add(520 + 160 * Math.sin(t / 84), 330, 235)
    add(1080 - 160 * Math.sin(t / 84), 330, 235)
  }
  if (stage === 3) add(800, 359, 415)
  return p
}
export function create(config, seed = 42177) {
  const rules = structuredClone(config)
  const players = rules.slots.map((slot, i) => ({
    ...slot,
    id: i,
    face: i % 2 ? -1 : 1,
    x: 800 + (i % 2 ? 1 : -1) * (i < 2 ? 257 : 493),
    y: FLOOR,
    vx: 0,
    vy: 0,
    ground: 0,
    drop: 0,
    coyote: 5,
    airJump: 1,
    rise: 1,
    wall: 1,
    airDodge: 1,
    ledge: 1,
    stocks: rules.stocks,
    damage: 0,
    meter: 0,
    ko: 0,
    falls: 0,
    dealt: 0,
    taken: 0,
    stun: 0,
    inv: 0,
    freeze: 0,
    dodge: 0,
    cool: 0,
    dash: 0,
    respawn: 0,
    out: 0,
    combo: 0,
    prev: {},
    buffer: {},
    chain: 0,
    follow: '',
    reaction: '',
    recoil: 0,
    motion: 'idle',
    elapsed: 0,
    stride: 0,
    wallKick: 0,
    grip: 0,
    stale: 0,
    anim: 0,
    land: 0,
    bot: {},
    think: 0,
    attack: null,
    lastHit: -1,
    hitAt: -999,
    hang: 0,
    dirTime: 0,
    dirLast: 0,
  }))
  return {
    rules,
    players,
    seed,
    t: 0,
    events: [],
    platforms: platforms(rules.stage, 0),
    over: false,
    order: [],
    training: rules.mode === 'Training',
  }
}
export function event(g, type, p, data = {}) {
  g.events.push({ type, x: p.x, y: p.y, id: p.id, dir: p.face, ...data })
}
export function enemies(g, p, q) {
  return p.id !== q.id && !q.out && !q.respawn && (g.rules.mode !== '2v2' || p.team !== q.team)
}
// Body landmarks are in stage units and sampled by both the renderer and simulation.
export function bodyPose(p) {
  const a = p.attack
  if (p.dodge) return { height: 0.64, lean: 10 }
  if (p.stun) return p.reaction === 'body' ? { height: 0.76, lean: 12 } : { height: 0.9, lean: -12 }
  if (!a || p.char !== 0) return {}
  const k = a.key,
    active = a.frame >= a.move.start && a.frame < a.move.start + a.move.active
  if (!active) return { height: 0.91, lean: a.frame < a.move.start ? -6 : 4 }
  if (k === 'down' || k === 'low') return { height: 0.59, lean: -10 }
  if (k === 'special' || k === 'impact') return { height: 0.78, lean: 32 }
  if (k === 'air' || k === 'dive') return { height: 0.81, lean: -8 }
  if (k === 'up' || k === 'rise') return { height: 0.96, lean: 5 }
  return { height: 0.92, lean: k === 'light' ? 9 : 20 }
}
export function hurt(p) {
  const f = fighters[p.char],
    low =
      p.attack?.move.pose === 12 || p.dodge || p.land > 3 || (p.prev.down && p.ground >= 0 && !p.attack)
  const profile = bodyPose(p)
  const h = f.h * (profile.height ?? (low ? 0.68 : 1)),
    x = p.x + p.face * (profile.lean ?? (p.attack?.move.travel ? 12 : 0))
  return [
    { x, y: p.y - h * 0.76, r: f.w * 0.94 },
    { x: p.x, y: p.y - h * 0.34, r: f.w * 1.14 },
  ]
}
export function hit(p) {
  const a = p.attack
  if (!a || a.frame < a.move.start || a.frame >= a.move.start + a.move.active) return null
  const m = a.move,
    k = (a.frame - m.start) / m.active
  const arc = p.char === 0 && (a.key === 'hook' || a.key === 'heavy')
  const lift = m.pose === 11 ? (1 - k) * 32 : arc ? (k - 0.4) * 29 : 0
  return {
    x: p.x + p.face * (m.x + (m.beam ? 150 * k : arc ? 6 * Math.sin(k * Math.PI) : 0)),
    y: p.y - m.y + lift,
    r: m.r * (1 + a.charge * 0.12),
  }
}
function start(g, p, k) {
  const move = fighters[p.char].moves[k]
  p.attack = { move, key: k, frame: 0, charge: 0, victims: [], held: 0 }
  p.chain = 0
  p.follow = ''
  p.stale = p.previous === k && g.t - p.lastAttack < 105 ? Math.min(4, p.stale + 1) : 0
  p.previous = k
  p.lastAttack = g.t
  p.dash = 0
  if (k === 'rise' || (k === 'special' && p.ground < 0)) p.rise = 0
  if (k === 'impact') event(g, 'focus', p)
}
function updateAttack(g, p, b) {
  const a = p.attack,
    m = a.move
  if (a.key === 'heavy' && a.frame === m.start - 3 && b.heavy && a.charge < 1) {
    if (!a.held) event(g, 'charge', p)
    a.held++
    if (a.held === 50) event(g, 'full', p)
    a.charge = Math.min(1, a.charge + 1 / 50)
    return
  }
  a.frame++
  if (a.frame === m.start) {
    if (a.key === 'rise') p.rise = 0
    if (m.lift || m.warp) {
      p.vy = -m.lift
      p.y -= m.warp || 0
      p.ground = -1
      p.coyote = 0
    }
    if (m.fall && p.ground < 0) p.vy = m.fall
    if (m.blink) {
      event(g, 'blink', p)
      p.x += m.blink * p.face
      p.inv = 4
    }
    event(g, 'swing', p, { strong: m.power >= 15, pose: m.pose, move: a.key, charge: a.charge })
  }
  if (hit(p) && m.travel) p.vx = p.face * m.travel
  if (a.frame >= m.start + m.active + m.end + p.stale * 2) p.attack = null
}
function impact(g, p, b, dx) {
  if (p.meter < 100) return false
  if (p.stun || b.dodge) {
    p.stun = p.freeze = p.dodge = 0
    p.inv = 26
    p.vx = 0
    p.vy = -5
    p.attack = null
    for (const q of g.players)
      if (enemies(g, p, q) && Math.hypot(q.x - p.x, q.y - p.y) < 210 && !q.inv) {
        q.vx = (Math.sign(q.x - p.x) || p.face) * 14
        q.vy = -7
        q.stun = 12
        q.attack = null
        q.ground = -1
      }
  } else if (p.ground < 0 && (b.jump || !p.rise || p.y > FLOOR)) {
    p.vy = -31
    p.vx = dx * 13
    p.inv = 18
    p.attack = null
    p.hang = 0
  } else if (!p.attack && !p.dodge) start(g, p, 'impact')
  else return false
  p.meter = 0
  event(g, 'burst', p)
  return true
}
function land(g, p, index) {
  if (p.ground < 0 && p.vy > 6) {
    event(g, 'dust', p)
    p.land = 6
  }
  Object.assign(p, {
    ground: index,
    y: g.platforms[index].y,
    vy: 0,
    coyote: 5,
    airJump: 1,
    airDodge: 1,
    rise: 1,
    wall: 1,
    ledge: 1,
  })
}
function move(g, p, b, old) {
  if (p.out) return
  if (p.respawn) {
    if (!--p.respawn) {
      Object.assign(p, { x: 800 + (p.id % 2 ? 1 : -1) * 145, y: 155, inv: 105, vy: 1 })
      event(g, 'spawn', p)
    }
    return
  }
  const f = fighters[p.char],
    dx = +!!b.right - +!!b.left,
    pressed = (k) => b[k] && !p.prev[k]
  for (const k of ['jump', 'dodge', 'heavy', 'light', 'special', 'impact'])
    if (pressed(k)) p.buffer[k] = 7
  const buf = p.buffer
  if (buf.impact && impact(g, p, b, dx)) {
    for (const k in buf) buf[k] = 0
  }
  if (p.freeze) {
    p.freeze--
    p.prev = b
    return
  }
  for (const k of [
    'cool',
    'inv',
    'chain',
    'land',
    'dodge',
    'dash',
    'drop',
    'dirTime',
    'coyote',
    'wallKick',
    'grip',
  ])
    if (p[k]) p[k]--
  if (p.ground >= 0) {
    p.x += g.platforms[p.ground].x - old[p.ground].x
    p.coyote = 5
  }
  if (p.hang) {
    p.hang--
    if (dx || b.jump || b.down || !p.hang) {
      p.hang = 0
      p.grip = b.down ? 0 : 8
      p.vy = b.down ? 4 : -18
      p.vx = dx * 8
      buf.jump = 0
    } else {
      p.prev = b
      return
    }
  }
  const wallSide = p.x < 800 ? 1 : -1,
    edge = wallSide === 1 ? LEFT : RIGHT
  if (p.stun) {
    p.stun--
    p.vx += dx * 0.14
    p.vy += b.jump ? -0.11 : b.down ? 0.14 : 0
    p.vx *= 0.981
  } else if (!p.dodge) {
    // Only a new neutral press after contact may shorten recovery.
    if (
      p.attack?.move.next &&
      p.chain &&
      buf.light &&
      !dx &&
      !b.down &&
      !b.jump &&
      p.ground >= 0 &&
      p.attack.frame >= p.attack.move.start + 3
    )
      p.attack = null
    if (!p.attack) {
      if (dx) p.face = dx
      if (pressed('down') && p.ground > 0) {
        p.drop = 13
        p.ground = -1
        p.y += 6
        p.coyote = 0
      }
      if (dx && dx !== (p.prev.right ? 1 : p.prev.left ? -1 : 0)) {
        if (p.dirTime && dx === p.dirLast && p.ground >= 0) {
          p.dash = 8
          event(g, 'dust', p)
        }
        p.dirTime = 13
        p.dirLast = dx
      }
      if (buf.dodge && !p.cool && (p.ground >= 0 || p.airDodge)) {
        p.dodge = 14
        p.inv = 11
        p.cool = 44
        p.vx = dx * 17
        p.dash = 0
        p.vy = p.ground >= 0 ? 0 : b.down ? 14 : b.jump ? -14 : 0
        if (p.ground < 0) p.airDodge = 0
        p.buffer = {}
        event(g, 'dash', p)
      } else if (buf.light || buf.heavy || buf.special) {
        let k
        if (buf.special) {
          const up = b.jump || (!dx && !b.down && p.ground < 0)
          k = up ? 'rise' : b.down ? 'low' : 'special'
          if (!p.rise && p.ground < 0 && (up || k === 'special')) k = null
        } else if (buf.heavy) k = 'heavy'
        else if (p.ground < 0) k = b.down ? 'dive' : 'air'
        else
          k = b.down
            ? 'down'
            : b.jump
              ? 'up'
              : dx
                ? 'side'
                : p.chain && f.moves.chain
                  ? p.follow || 'chain'
                  : 'light'
        if (k) {
          start(g, p, k)
          p.buffer = {}
          p.inv = 0
        }
      } else if (buf.jump) {
        const ground = p.ground >= 0 || p.coyote > 0
        const wall = !ground && p.wall && Math.abs(edge - p.x) < 46 && p.y > FLOOR && p.y < FLOOR + 208
        if (ground || wall || p.airJump) {
          if (wall) {
            p.wall = 0
            p.wallKick = 10
            p.vx = -wallSide * 13
          } else if (!ground) p.airJump--
          p.vy = -f.jump * (ground ? 1 : 0.94)
          p.ground = -1
          p.coyote = 0
          buf.jump = 0
          p.dash = 0
          event(g, 'jump', p, { air: !ground })
        }
      }
    }
    if (!p.dodge) {
      const accel = p.ground >= 0 ? f.acc : f.air
      p.vx = toward(p.vx, dx * f.speed * (p.attack ? 0.35 : 1), accel * (p.attack ? 0.55 : 1))
      if (p.dash) p.vx = p.face * f.speed * 1.62
      if (p.prev.jump && !b.jump && p.vy < -9 && !p.attack && !p.inv) p.vy *= 0.48
      if (b.down && p.vy > 0) p.vy = Math.max(p.vy, 21)
    }
    if (p.attack) updateAttack(g, p, b)
  }
  for (const k in p.buffer) if (p.buffer[k]) p.buffer[k]--
  p.prev = b
  p.anim += Math.abs(p.vx)
  const y = p.y
  p.x += p.vx
  if (!p.dodge) p.vy = Math.min(30, p.vy + (p.stun ? 0.76 : 1.04))
  p.y += p.vy
  const was = p.ground
  p.ground = -1
  for (let i = 0; i < g.platforms.length; i++) {
    const a = g.platforms[i]
    if (i && p.drop) continue
    if (y <= a.y + 0.01 && p.y >= a.y && Math.abs(p.x - a.x) <= a.w / 2 + 5) {
      p.ground = was
      land(g, p, i)
      break
    }
  }
  if (p.ground < 0 && p.y > FLOOR + 6 && p.y < FLOOR + 210 && (p.x - edge) * wallSide < 55) {
    if (
      p.ledge &&
      !p.stun &&
      !p.attack &&
      !b.down &&
      p.y < FLOOR + 83 &&
      Math.abs(p.x - edge) < 30 &&
      dx === wallSide
    ) {
      Object.assign(p, {
        x: edge - wallSide * 26,
        y: FLOOR + 76,
        hang: 19,
        inv: 26,
        vx: 0,
        vy: 0,
        ledge: 0,
      })
    } else if ((p.x - edge) * wallSide > 0) {
      p.x = edge - wallSide * 2
      p.vx = 0
    }
  }
}
// Point in the overlap nearest the striking limb, including sweeps and aerial hits.
function contact(box, q) {
  let best,
    nearest = Infinity
  for (const [part, h] of hurt(q).entries()) {
    const dx = box.x - h.x,
      dy = box.y - h.y,
      d = Math.hypot(dx, dy)
    if (d > box.r + h.r || d >= nearest) continue
    nearest = d
    const fraction = d ? Math.min(1, h.r / d) : 0
    best = { x: h.x + dx * fraction, y: h.y + dy * fraction, part }
  }
  return best
}
function connect(g, p, q, a, point) {
  const m = a.move,
    dir = m.x < 35 ? Math.sign(q.x - p.x) || p.face : p.face
  const close = g.t - q.hitAt < 36
  q.combo = close ? q.combo + 1 : 1
  const scale = (1 + a.charge * 0.55) * g.rules.damage * (1 - 0.07 * p.stale)
  const dmg = Math.max(1, Math.round(m.damage * scale))
  let power =
    ((m.power * (1 + a.charge * 0.45) + q.damage * (0.114 + m.power * 0.003)) * (1 - 0.045 * p.stale)) /
    fighters[q.char].weight
  const link = !!m.next
  if (link) power *= m.linkScale ?? 0.72
  const angle = ((q.ground >= 0 ? Math.abs(m.angle) : m.angle) * Math.PI) / 180
  q.vx = dir * (m.pull ? -13 : Math.cos(angle) * power)
  q.vy = m.pull ? -4 : -Math.sin(angle) * power
  q.ground = -1
  q.coyote = 0
  q.dash = q.hang = q.dodge = 0
  q.attack = null
  q.chain = 0
  q.follow = ''
  q.buffer = {}
  q.stun = Math.round(clamp(6 + power * 1.18, 10, 54))
  if (link) q.stun = Math.max(q.stun, 12)
  q.recoil = q.stun
  q.reaction =
    power > 20
      ? 'launch'
      : point.y > q.y - fighters[q.char].h * 0.33
        ? 'leg'
        : point.part === 0
          ? 'head'
          : 'body'
  if (q.combo >= 5) {
    q.inv = q.stun + 14
    q.combo = 0
  }
  q.damage += dmg
  q.taken += dmg
  p.dealt += dmg
  q.lastHit = p.id
  q.hitAt = g.t
  p.meter = Math.min(100, p.meter + Math.ceil(dmg * 1.62))
  const tier =
    a.key === 'impact'
      ? 3
      : a.key === 'heavy' || m.power >= 15
        ? 2
        : a.key === 'hook' || m.power >= 10
          ? 1
          : 0
  const stop = [3 + Number(power > 8), 5, 6 + Math.round(2 * a.charge), 11][tier]
  q.freeze = Math.max(q.freeze, stop)
  p.freeze = Math.max(p.freeze, stop)
  if (link) {
    p.chain = 23
    p.follow = m.next
  }
  if (m.bounce) p.vy = -m.bounce
  a.victims.push(q.id)
  event(g, 'hit', q, {
    x: point.x,
    y: point.y,
    tier,
    stop,
    move: a.key,
    charge: a.charge,
    reaction: q.reaction,
    vx: q.vx,
    vy: q.vy,
    source: p.char,
    target: q.char,
    dir,
    power,
    dmg,
    attacker: p.id,
    combo: q.combo,
  })
}
function knockout(g, p) {
  if (p.x >= -185 && p.x <= 1785 && p.y >= -335 && p.y <= 1020) return
  const q = g.players[p.lastHit]
  if (q && g.t - p.hitAt < 390) q.ko++
  event(g, 'ko', p)
  if (!g.training && !g.infinite) p.stocks--
  const fresh = create(g.rules).players[p.id]
  Object.assign(p, fresh, {
    ko: p.ko,
    falls: p.falls + 1,
    taken: p.taken,
    dealt: p.dealt,
    stocks: p.stocks,
    out: p.stocks ? 0 : g.t,
    respawn: p.stocks ? 64 : 0,
    ground: -1,
    coyote: 0,
  })
}
function finish(g) {
  const teams = g.rules.mode === '2v2'
  const side = (p) => (teams ? p.team : p.id)
  const alive = new Set(g.players.filter((p) => !p.out).map(side))
  if (g.training || (alive.size > 1 && (!g.rules.minutes || g.t < g.rules.minutes * 3600))) return
  const score = (p) => p.stocks * 1e9 + (p.out ? p.out : 0) * 100 + p.ko * 1000 - p.damage
  const total = (p) => g.players.reduce((n, q) => n + (side(q) === side(p) ? score(q) : 0), 0)
  const sorted = [...g.players].sort((a, b) => total(b) - total(a) || score(b) - score(a))
  g.order = sorted.map((p) => p.id)
  g.winners = sorted.filter((p) => total(p) === total(sorted[0])).map((p) => p.id)
  g.draw = g.winners.some((i) => side(g.players[i]) !== side(sorted[0]))
  g.over = true
}
function separate(g) {
  for (const p of g.players)
    for (const q of g.players) {
      if (
        p.id >= q.id ||
        p.out ||
        q.out ||
        p.respawn ||
        q.respawn ||
        p.ground < 0 ||
        p.ground !== q.ground ||
        p.dodge ||
        q.dodge ||
        p.stun ||
        q.stun ||
        p.freeze ||
        q.freeze
      )
        continue
      const a = fighters[p.char],
        b = fighters[q.char]
      const delta = q.x - p.x,
        overlap = a.w + b.w - Math.abs(delta)
      if (overlap <= 0) continue
      const correction = (overlap * (Math.sign(delta) || 1)) / (a.weight + b.weight)
      p.x -= correction * b.weight
      q.x += correction * a.weight
    }
}
function advanceMotion(g, p, face) {
  const running = Math.abs(p.vx) > 1.5
  const was = p.motion
  let motion = 'idle'
  if (p.stun) motion = 'react'
  else if (p.attack) motion = 'attack'
  else if (p.hang || p.grip) motion = 'hang'
  else if (p.dodge) motion = p.ground < 0 ? 'airDodge' : 'dodge'
  else if (p.wallKick) motion = 'wall'
  else if (p.ground < 0) motion = p.vy < -4 ? 'jump' : p.vy > 4 ? 'fall' : 'apex'
  else if (p.land > 2) motion = 'land'
  else if (p.dash) motion = 'dash'
  else if (face !== p.face || (was === 'turn' && p.elapsed < 5)) motion = 'turn'
  else if (p.prev.down) motion = 'crouch'
  else if (running) motion = was === 'run' || (was === 'start' && p.elapsed >= 5) ? 'run' : 'start'
  else if (was === 'run' || was === 'start' || (was === 'brake' && p.elapsed < 6)) motion = 'brake'
  if (motion === 'run') {
    const step = Math.floor(p.stride / 133)
    p.stride += Math.abs(p.vx)
    if (Math.floor(p.stride / 133) !== step) event(g, 'step', p)
  } else p.stride = 0
  p.elapsed = was === motion ? p.elapsed + 1 : 0
  p.motion = motion
}
export function tick(g, inputs = []) {
  if (g.over) return
  g.t++
  g.events = []
  const old = g.platforms
  g.platforms = platforms(g.rules.stage, g.t)
  const frames = g.players.map((p, i) => (p.cpu ? decide(g, p) : inputs[i] || {}))
  for (const p of g.players) {
    const facing = p.face,
      wasFrozen = p.freeze
    move(g, p, frames[p.id], old)
    if (!wasFrozen && !p.respawn && !p.out) advanceMotion(g, p, facing)
  }
  separate(g)
  // Gather contacts before resolving trades.
  const hits = []
  for (const p of g.players) {
    const box = hit(p)
    if (!box || p.freeze) continue
    for (const q of g.players) {
      if (
        q === p ||
        q.out ||
        q.respawn ||
        q.inv ||
        p.attack.victims.includes(q.id) ||
        (!g.rules.friendly && !enemies(g, p, q))
      )
        continue
      const point = contact(box, q)
      if (point) hits.push([p, q, p.attack, point])
    }
  }
  for (const h of hits) connect(g, ...h)
  for (const p of g.players) if (!p.out && !p.respawn) knockout(g, p)
  finish(g)
}
