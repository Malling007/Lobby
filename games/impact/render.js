import { fighters, colors } from './roster.js'
import { hit, hurt, clamp } from './engine.js'
import { sample, basic, clips, sheetsFor, celebration } from './animation.js'
const images = {},
  loading = {}
export function loadArt(scope) {
  const keys =
    scope === 'menu'
      ? [
          'platform',
          ...[0, 1, 2, 3].flatMap((i) => ['face' + i, 'pose' + i]),
          ...'01234'.split('').map((i) => 'stage' + i),
        ]
      : scope
        ? [...sheetsFor(scope.players), ...(scope.rules.stage === 0 ? ['distance'] : [])]
        : [...clips, 'distance']
  const decode = async (key) => {
    const im = new Image()
    im.src = 'art/' + key + '.webp'
    await im.decode()
    images[key] = im
  }
  return Promise.all([
    !scope && loadArt('menu'),
    ...keys.map(
      (key) =>
        (loading[key] ??= decode(key).catch((err) => {
          delete loading[key]
          if (scope === 'menu') throw err
          console.warn('Using base art for ' + key)
        })),
    ),
  ])
}
// Cache only recent cels. Avoid full-canvas blend passes for the rim light.
const painted = new Map()
function lighting(a, char, palette, stage) {
  const id = [a.sheet, a.i, palette || 0, stage].join('/')
  if (painted.has(id)) return painted.get(id)
  const [x, y, w, h] = a.rect
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  const ctx = sheet.getContext('2d', { willReadFrequently: !!palette })
  const img = images[a.sheet]
  ctx.drawImage(img, x, y, w, h, 0, 0, w, h)
  if (palette) {
    // Change the signature fabric or armor, leaving skin tones, highlights and ink alone.
    const pixels = ctx.getImageData(0, 0, w, h)
    const d = pixels.data
    const target = [
      [0.14, 0.47, 1],
      [0.91, 0.16, 0.58],
      [0.12, 0.93, 0.6],
    ][palette - 1]
    if (target)
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i],
          g = d[i + 1],
          b = d[i + 2]
        if (!d[i + 3]) continue
        const amount = [
          r - Math.max(g, b) - Math.max(0, g - b) * 2.1,
          Math.min(r, g) - b,
          b - Math.max(g, r * 0.74),
          Math.min(g, b) - r,
        ][char]
        if (amount <= 8) continue
        const high = Math.max(r, g, b),
          low = Math.min(r, g, b)
        const blend = Math.min(1, (amount - 8) / 28)
        for (let k = 0; k < 3; k++) d[i + k] += (low + (high - low) * target[k] - d[i + k]) * blend
      }
    ctx.putImageData(pixels, 0, 0)
  }
  if (stage >= 0) {
    const rim = ctx.createLinearGradient(0, 0, w, h)
    rim.addColorStop(0, ['#abeaff', '#fffadb', '#ffb43a', '#ffeca2', '#e1b5ff'][stage])
    rim.addColorStop(0.52, '#fffffc12')
    rim.addColorStop(1, ['#fa70db', '#ffb5ce', '#ff7324', '#ffcb81', '#a467eb'][stage])
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = 0.19
    ctx.fillStyle = rim
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'destination-over'
    ctx.globalAlpha = 0.72
    // Two-pixel silhouette light along the camera-left edge.
    const glow = document.createElement('canvas')
    glow.width = w
    glow.height = h
    const light = glow.getContext('2d')
    light.drawImage(sheet, -2, -2)
    light.globalCompositeOperation = 'source-in'
    light.fillStyle = rim
    light.fillRect(0, 0, w, h)
    ctx.drawImage(glow, 0, 0)
  }
  if (painted.size >= 128) painted.delete(painted.keys().next().value)
  painted.set(id, sheet)
  return sheet
}
export function colorPortrait(img, char, palette) {
  const key = 'bust' + char
  img
    .decode()
    .then(() => {
      if (!img.isConnected) return
      images[key] = img
      const portrait = lighting(
        { sheet: key, rect: [0, 0, img.naturalWidth, img.naturalHeight] },
        char,
        palette,
        -1,
      )
      img.src = portrait.toDataURL('image/webp', 0.94)
      img.style.filter = 'none'
    })
    .catch(() => {})
}
export function winnerFrame(canvas, t, char, palette) {
  const a = celebration(t, char)
  if (!a || !images[a.sheet]) return false
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const z = char === 1 ? 3.2 : 4
  ctx.drawImage(
    lighting(a, char, palette, -1),
    (canvas.width - a.w * z) / 2,
    canvas.height - a.h * z,
    a.w * z,
    a.h * z,
  )
  return true
}
const tau = Math.PI * 2
export const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export const tag = (p) => (p.cpu ? 'CPU' + (p.id > 1 ? ' ' + (p.id + 1) : '') : 'P' + (p.id + 1))
export function camera(g, cam) {
  const active = g.players.filter((p) => !p.out && !p.respawn)
  if (!active.length) return cam
  const xs = active.map((p) => p.x),
    ys = active.map((p) => p.y)
  const l = Math.min(...xs),
    r = Math.max(...xs),
    u = Math.min(...ys),
    b = Math.max(...ys)
  const z = clamp(Math.min(1600 / (r - l + 490), 900 / (b - u + 465)), 0.86, g.over ? 1.42 : 1.29)
  const margin = Math.max(0, 800 - 800 / z)
  const look = active.reduce((a, p) => a + clamp(p.vx, -14, 14), 0) / active.length
  const x = clamp((l + r) / 2 + look * 2, 800 - margin - 62, 800 + margin + 62)
  const y = clamp((u + b) / 2 - 93, 335, 505)
  cam.x += (x - cam.x) * 0.09
  cam.y += (y - cam.y) * 0.085
  cam.z += (z - cam.z) * (z < cam.z ? 0.155 : 0.048)
  return cam
}
export function renderer(canvas, settings, profile = {}) {
  const c = canvas.getContext('2d', { alpha: false })
  let cut,
    recent,
    cam,
    fx,
    shake,
    flash,
    trails,
    ground = [],
    stageId = 0,
    kick = 0,
    final = 0,
    finalDir = 1,
    focus = 0
  function reset() {
    cam = { x: 800, y: 450, z: 1 }
    cut = null
    recent = []
    fx = []
    shake = flash = 0
    trails = []
    focus = kick = final = 0
  }
  reset()
  function polygon(fill, ...pts) {
    c.beginPath()
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  function ring(x, y, r, col, line = 3, ratio = 1) {
    c.beginPath()
    c.ellipse(x, y, r, r * ratio, 0, 0, tau)
    c.strokeStyle = col
    c.lineWidth = line
    c.stroke()
  }
  function label(str, x, y, size, color = '#fff', align = 'center', border = 6, width = 900) {
    c.font = size + 'px ImpactDisplay, sans-serif'
    c.textAlign = align
    c.lineJoin = 'round'
    c.lineWidth = border
    c.strokeStyle = '#09091b'
    c.save()
    c.translate(x, y)
    c.transform(1, 0, -0.15, 1, 0, 0)
    if (border) c.strokeText(str, 0, 0, width)
    c.fillStyle = color
    c.fillText(str, 0, 0, width)
    c.restore()
  }
  function backdrop(g, t) {
    const stage = g.rules.stage,
      img = images['stage' + stage]
    const w = stage ? 1394 : 1600,
      h = stage ? 870 : 900,
      x = 800 - w / 2,
      y = 560 - h * [0.617, 0.57, 0.566, 0.546, 0.54][stage]
    if (stage === 0 && images.distance) {
      const z = cam.z
      const sw = 2020 / Math.pow(z, 0.76),
        sh = (sw * 9) / 16
      c.drawImage(
        images.distance,
        cam.x - (cam.x - 800) * 0.22 - sw / 2,
        cam.y - (cam.y - 450) * 0.19 - sh / 2,
        sw,
        sh,
      )
      // The near roofline and signs slide past the skyline as the camera tracks.
      for (const dir of [-1, 1]) {
        c.save()
        c.translate(800 + (cam.x - 800) * 0.33, 450 + (cam.y - 450) * 0.29)
        c.scale(1 / Math.pow(z, 0.38), 1 / Math.pow(z, 0.38))
        c.translate(-800, -450)
        c.translate(0, y)
        c.scale(w / 836, h / 470)
        c.beginPath()
        const points =
          dir < 0
            ? [
                0, -160, 92, -160, 92, 28, 114, 42, 114, 150, 133, 158, 133, 220, 96, 226, 96, 280, 88,
                280, 88, 296, 47, 296, 47, 358, 74, 359, 74, 389, 57, 400, 57, 640, 0, 640,
              ]
            : [
                836, -160, 756, -160, 756, 34, 752, 62, 752, 88, 724, 88, 724, 166, 704, 168, 704, 223,
                727, 223, 727, 258, 751, 258, 751, 326, 770, 326, 770, 367, 756, 380, 774, 400, 774, 640,
                836, 640,
              ]
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
        c.lineTo(dir < 0 ? -280 : 1100, 640)
        c.lineTo(dir < 0 ? -280 : 1100, -160)
        c.clip()
        c.drawImage(img, 0, 0, 836, 470)
        c.drawImage(img, 0, 0, img.width, 3, 0, -160, 836, 161)
        c.drawImage(img, 0, img.height - 3, img.width, 3, 0, 469, 836, 171)
        c.drawImage(
          img,
          dir < 0 ? 0 : img.width - 8,
          0,
          8,
          img.height,
          dir < 0 ? -280 : 835,
          -160,
          281,
          800,
        )
        c.restore()
      }
      c.save()
      c.translate(0, y)
      c.scale(w / 836, h / 470)
      c.beginPath()
      for (const [a, b] of [
        [98, 297],
        [136, 277],
        [698, 277],
        [738, 297],
        [738, 310],
        [721, 329],
        [701, 329],
        [685, 353],
        [641, 353],
        [623, 375],
        [552, 375],
        [505, 406],
        [471, 414],
        [471, 650],
        [359, 650],
        [359, 407],
        [309, 395],
        [286, 372],
        [206, 372],
        [189, 351],
        [149, 353],
        [135, 332],
        [113, 328],
        [98, 309],
      ])
        c.lineTo(a, b)
      c.clip()
      c.drawImage(img, 0, 0, 836, 470)
      c.drawImage(img, 0, img.height - 6, img.width, 6, 0, 469, 836, 182)
      c.globalCompositeOperation = 'lighter'
      c.fillStyle = 'rgba(23,229,255,' + (0.34 + 0.23 * Math.sin(t * 0.046)) + ')'
      c.fillRect(143, 307, 549, 5)
      c.restore()
    } else {
      // The upper scene moves independently. Never shift the solid landing surface.
      // Extend the distant scenery into the tracking margins.
      c.drawImage(img, 0, 0, img.width, img.height * 0.44, -480, -400, 2560, 1810)
      c.drawImage(img, x, y, w, h)
      for (const dir of [-1, 1]) {
        c.save()
        c.translate(800 + (dir * w) / 2, y)
        c.scale(-1, 1)
        c.drawImage(
          img,
          dir > 0 ? img.width * 0.8 : 0,
          0,
          img.width * 0.2,
          img.height,
          dir > 0 ? -w * 0.2 : 0,
          0,
          w * 0.2,
          h,
        )
        c.restore()
      }
      if (y + h < 1110)
        c.drawImage(img, 0, img.height * 0.964, img.width, img.height * 0.036, x, y + h - 1, w, 420)
      if (stage && settings.quality) {
        const depth = [0, 0.58, 0.36, 0.62, 0.7][stage]
        const scale = 1.48 / Math.pow(cam.z, depth)
        const edge = [0, 0.517, 0.518, 0.478, 0.478][stage]
        const bottom = y + h * edge
        const distantX = 800 + (cam.x - 800) * depth
        const distantY = bottom + (cam.y - 450) * 0.18
        const targetH = bottom - (distantY - h * edge * scale)
        c.drawImage(
          img,
          0,
          0,
          img.width,
          img.height * edge,
          distantX - (w * scale) / 2,
          bottom - targetH,
          w * scale,
          targetH + 1,
        )
        // Blend the horizon above the deck back into the original painted perspective.
        for (let i = 0; i < 16; i++) {
          const a = i / 16
          c.globalAlpha = a * a * (3 - 2 * a)
          c.drawImage(
            img,
            0,
            img.height * (edge - (1 - a) * 0.108),
            img.width,
            img.height * 0.0072,
            x,
            bottom - (1 - a) * h * 0.108,
            w,
            h * 0.0072 + 1,
          )
        }
        c.globalAlpha = 1
      }
    }
    c.save()
    c.globalCompositeOperation = 'lighter'
    if (settings.quality && stage <= 2) {
      // Small atmospheric layers move in front of the distant skyline.
      for (let i = 0; i < 6; i++) {
        const u = stage === 2 ? 260 + (i % 2) * 1070 : ((t * 0.48 + i * 383) % 2080) - 240
        const v = stage === 2 ? 546 - ((t + i * 57) % 330) : 400 + Math.sin(i + t / 170) * 62
        c.save()
        c.translate(u, v)
        c.scale(stage === 2 ? 0.35 : 1.75, 0.39)
        const fog = c.createRadialGradient(0, 0, 1, 0, 0, 156)
        fog.addColorStop(0, stage === 0 ? '#84a4ff28' : '#ffe6e433')
        fog.addColorStop(1, '#ffffff00')
        c.fillStyle = fog
        c.fillRect(-157, -157, 314, 314)
        c.restore()
      }
    }
    if (stage === 2) {
      c.save()
      c.translate(800, 664)
      c.rotate(t * 0.018)
      for (let i = 0; i < 12; i++) {
        c.fillStyle = '#ff892b5a'
        c.fillRect(56, -4, 12, 8)
        c.rotate(tau / 12)
      }
      ring(0, 0, 54, '#ffb95740', 6)
      c.restore()
    }
    if (stage === 0) {
      for (let i = 0; i < 5; i++) {
        const u = ((t * (1.9 + i * 0.42) + i * 551) % 2050) - 185,
          v = 162 + ((i * 79) % 182)
        const grad = c.createLinearGradient(u - 78, 0, u, 0)
        grad.addColorStop(0, '#2f75ff00')
        grad.addColorStop(1, i % 2 ? '#ff5589' : '#6befff')
        c.fillStyle = grad
        c.fillRect(u - 78, v, 76, 2)
        c.fillStyle = '#fff'
        c.fillRect(u - 9, v - 1, 12, 3)
      }

      c.globalAlpha = 0.3
      for (let j = 0; j < 20; j++) c.fillRect(320 + j * 50, 244 + Math.sin(j * 4) * 60, 3, 5)
    }
    if (settings.quality !== 0)
      for (let i = 0; i < 58; i++) {
        let u = ((i * 631 + t * 0.53) % 1850) - 128,
          v = (i * 163 + t * (stage === 1 ? 1.4 : -0.65)) % 935
        if (v < 0) v += 935
        c.globalAlpha = 0.32 + 0.3 * Math.sin(t / 23 + i)
        c.fillStyle = ['#7ddfff', '#ff7798', '#ff8a28', '#ffd893', '#b7a0ed'][stage]
        if (stage === 3) c.fillRect(u, 440 + v * 0.45, 12 + 9 * Math.sin(i + t * 0.03), 2)
        else if (stage === 1) {
          c.save()
          c.translate(u, v)
          c.rotate(i + t * 0.045)
          c.fillRect(-6, -2, 12, 5)
          c.restore()
        } else c.fillRect(u, v, 3, stage === 2 ? 10 : 3)
      }
    c.restore()
    if (settings.quality && stage !== 4) {
      const sun = ['#63deff', '#ffedcf', '#ffab61', '#ffe98d'][stage]
      const x = 800 + (cam.x - 800) * 0.31 + Math.sin(t * 0.013) * 290
      const glow = c.createLinearGradient(x - 105, 0, x + 105, 0)
      glow.addColorStop(0, sun + '00')
      glow.addColorStop(0.5, sun + '45')
      glow.addColorStop(1, sun + '00')
      c.fillStyle = glow
      c.fillRect(x - 106, 545, 212, 29)
    }
    for (const a of g.platforms.slice(1)) {
      c.save()
      c.translate(a.x, a.y)
      const w = a.w / 2
      if (!stage) {
        c.beginPath()
        c.moveTo(-w, 1)
        c.lineTo(-w + 9, -5)
        c.lineTo(w - 7, -5)
        c.lineTo(w, 1)
        c.lineTo(w - 3, 12)
        c.lineTo(w - 29, 23)
        c.lineTo(w - 59, 23)
        c.lineTo(w - 66, 31)
        c.lineTo(-w + 55, 31)
        c.lineTo(-w + 44, 24)
        c.lineTo(-w + 15, 24)
        c.closePath()
        c.clip()
        c.drawImage(images.platform, -w, -5, w * 2, 36)
      } else {
        const col = ['', '#ffd477', '#ff8027', '#ffe88c'][stage]
        polygon(
          '#241c36',
          -w,
          0,
          w,
          0,
          w - 16,
          24,
          w * 0.44,
          24,
          w * 0.38,
          34,
          -w * 0.38,
          34,
          -w * 0.44,
          24,
          -w + 16,
          24,
        )
        polygon(stage === 2 ? '#736267' : '#915245', -w, 0, w, 0, w - 12, 16, -w + 12, 16)
        c.fillStyle = col
        c.fillRect(-w, -3, a.w, 6)
        c.fillRect(-w * 0.32, 21, w * 0.64, 4)
        for (let j = -1; j < 2; j++)
          polygon(col, j * 29 - 7, 7, j * 29, 7, j * 29 + 6, 15, j * 29 - 1, 15)
      }
      c.restore()
    }
  }
  function sprite(p, a, t, alpha = 1, trail = false) {
    if (!a || !images[a.sheet]) a = basic(p, p.elapsed)
    const { sheet, rect, w, h, anchor, lift = 0 } = a
    const lit = settings.quality === 2
    const img = lit || p.palette ? lighting(a, p.char, p.palette, lit ? stageId : -1) : images[sheet]
    const src = lit || p.palette ? [0, 0, img.width, img.height] : rect
    const x = -w * anchor
    c.save()
    c.translate(p.x, p.y + 2 - lift + (p.hang ? Math.max(0, h - 82) : 0))
    c.scale(p.face, 1)
    if (!trail) {
      const floor = ground
        .filter((z) => Math.abs(p.x - z.x) <= z.w / 2 && z.y >= p.y - 3)
        .sort((a, b) => a.y - b.y)[0]
      if (floor) {
        const d = Math.max(0, floor.y - p.y + lift)
        c.save()
        c.translate(0, d)
        c.beginPath()
        c.rect((floor.x - p.x) * p.face - floor.w / 2, -13, floor.w, floor === ground[0] ? 48 : 20)
        c.clip()
        c.globalAlpha = 0.72 * Math.max(0.12, 1 - d / 360)
        const r = fighters[p.char].w * 1.72
        const shade = c.createRadialGradient(0, 0, 0, 0, 0, r)
        shade.addColorStop(0, '#05061b')
        shade.addColorStop(0.6, '#08071fc7')
        shade.addColorStop(1, '#08071800')
        c.save()
        c.scale(1, 0.17)
        c.fillStyle = shade
        c.fillRect(-r, -r, r * 2, r * 2)
        c.restore()
        if (settings.quality && d < 105) {
          c.globalAlpha *= 0.47
          c.transform(1, 0, 0.19, -0.46, 0, d * 0.46)
          c.drawImage(img, ...src, x, -h, w, h)
        }
        c.restore()
      }
    }
    c.globalAlpha = alpha * (p.inv && t % 8 < 3 ? 0.56 : 1)
    c.drawImage(img, ...src, x, -h, w, h)
    if (!trail && ((p.freeze && settings.flashes !== false) || p.dodge)) {
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha *= p.dodge ? 0.32 : 0.56
      c.drawImage(img, ...src, x, -h, w, h)
    }
    c.restore()
    return h + lift
  }
  function player(g, p, t, dev, count) {
    const f = fighters[p.char],
      color = colors[p.id]
    const art = sample(p, count, dev)
    const h = sprite(p, art, t)
    const boxing = ['snap', 'cross', 'finish'].includes(art?.sheet.split('-').at(-1))
    if (p.meter === 100) {
      c.save()
      c.globalAlpha = 0.6 + 0.25 * Math.sin(t * 0.1)
      ring(p.x, p.y - 4, f.w * 1.6, '#ffe579', 3, 0.19)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = '#ffe876'
        c.fillRect(p.x + Math.sin(t * 0.03 + i * 2) * f.w, p.y - ((t + i * 19) % 72), 4, 7)
      }
      c.restore()
    }
    if (p.dodge || p.inv > 28) ring(p.x, p.y - f.h * 0.5, f.h * 0.58, color + 'bc', 4)
    const box = hit(p)
    if (p.attack) {
      const a = p.attack,
        m = a.move
      c.save()
      c.translate(p.x, p.y)
      c.scale(p.face, 1)
      if (a.frame < m.start && (a.charge || a.key === 'impact')) {
        c.beginPath()
        c.arc(0, -76, 94, -Math.PI / 2, tau * (a.key === 'impact' ? 1 : a.charge) - Math.PI / 2)
        c.strokeStyle = a.charge >= 1 ? '#ffe366' : f.color
        c.lineWidth = 7
        c.stroke()
        ring(0, -76, 86 + 4 * Math.cos(t * 0.32), '#ffffff99', 2)
        label(a.key === 'impact' ? 'IMPACT' : '', 0, -f.h - 48, 32)
      }
      if (box) {
        const r = box.r,
          u = (box.x - p.x) * p.face,
          v = box.y - p.y
        c.globalAlpha = 0.78
        if (m.beam) {
          c.fillStyle = f.color
          c.fillRect(0, v - 45, u, 90)
          c.fillStyle = 'white'
          c.fillRect(0, v - 18, u, 36)
        }
        if (boxing && p.char) {
          // Keep the frame of contact clear. Accents follow the direction of each strike.
          const age = a.frame - m.start
          const end = ['upper', 'burst', 'roundhouse'].includes(a.key)
          if (settings.effects !== 0 && age < 4) {
            c.translate(u, v)
            c.globalAlpha = 0.9 - age * 0.19
            if (p.char === 1) {
              c.rotate(end ? -0.99 : a.key === 'chain' ? 0.13 : 0)
              for (const j of [-1, 1]) {
                const y = j * (end ? 32 : 22)
                polygon('#fff4bb', -65, y, 5, y - j * 4, 17, y - j * 2, -5, y + j)
                polygon('#ff9c14', -50, y + j * 6, 7, y + j * 4, 15, y + j * 5, -18, y + j * 8)
              }
            } else if (p.char === 2) {
              c.rotate(a.key === 'chain' ? 0.45 : -0.22)
              if (end) {
                c.translate(-age * 3, 0)
                c.scale(0.48, 1)
                ring(0, 0, 45 + age * 7, '#ad66ff', 6)
                ring(0, 0, 40 + age * 8, '#a8feff', 2.5)
              } else {
                c.strokeStyle = '#87fffe'
                c.lineWidth = 3
                c.beginPath()
                c.ellipse(-18, 1, 44 + age * 3, 16, 0, -1.8, 1.9)
                c.stroke()
              }
            } else {
              c.rotate(end ? -0.64 : a.key === 'chain' ? -1.07 : -0.12)
              c.beginPath()
              c.moveTo(-77, 0)
              c.quadraticCurveTo(-3, -48, 20, 11)
              c.quadraticCurveTo(-12, -34, -77, 0)
              c.fillStyle = end ? '#ff6435' : '#84f9e7'
              c.fill()
              if (end) {
                c.rotate(0.18)
                c.strokeStyle = '#fff4c4'
                c.lineWidth = 2
                c.stroke()
              }
            }
          }
        } else if (boxing) {
          // The painted sleeve is the primary smear. Track the glove with short speed lines.
          const age = a.frame - m.start
          if (settings.effects !== 0 && age < 2) {
            c.translate(u, v)
            c.rotate(a.key === 'hook' ? -0.31 : -0.035)
            c.globalAlpha = age ? 0.38 : 0.86
            polygon('#fff4ca', -61, -10, -14, -13, 7, -11, -18, -10)
            polygon(f.color, -43, 12, -9, 10, 6, 11, -11, 13)
          }
        } else if (m.x === 0 || p.char === 2) {
          ring(u, v, r, f.color, 10, m.fall ? 0.34 : 1)
          ring(u, v, r * 0.87, '#fff', 3, m.fall ? 0.34 : 1)
        } else {
          c.translate(u, v)
          c.rotate(-m.angle * 0.009)
          c.beginPath()
          c.moveTo(-r * 1.6, -r * 0.93)
          c.quadraticCurveTo(r * 2, -r * 0.7, r * 0.35, r)
          c.quadraticCurveTo(r * 1.1, -r * 0.42, -r * 1.6, -r * 0.93)
          c.fillStyle = f.color
          c.fill()
          c.strokeStyle = '#fff'
          c.lineWidth = 3
          c.stroke()
        }
      }
      c.restore()
    }
    const stable = (['idle', 'run', 'start', 'turn', 'brake'].includes(p.motion) || boxing) && !p.stun
    const y = p.y - (stable ? Math.max(h, f.h + 3) : h) - 15
    label(tag(p), p.x, y - 18, 29, color, 'center', 5)
    polygon('#08091b', p.x - 13, y - 14, p.x + 13, y - 14, p.x, y + 3)
    polygon(color, p.x - 9, y - 12, p.x + 9, y - 12, p.x, y)
    if (dev?.boxes) {
      for (const b of hurt(p)) ring(b.x, b.y, b.r, '#34ff88')
      if (box) ring(box.x, box.y, box.r, 'red')
    }
    if (dev?.vector) {
      c.strokeStyle = 'yellow'
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(p.x, p.y - 55)
      c.lineTo(p.x + p.vx * 10, p.y - 55 + p.vy * 10)
      c.stroke()
    }
  }
  function update(g) {
    camera(g, cam)
    shake *= settings.shake ? 0.73 : 0
    kick *= 0.71
    focus *= 0.78
    const density = settings.effects ?? 2
    flash *= 0.64
    for (const raw of g.events) {
      const e = { ...raw }
      if (['swing', 'step', 'charge', 'full'].includes(e.type)) continue
      const ko = e.type === 'ko',
        hit = e.type === 'hit'
      if (ko) {
        e.x = clamp(e.x, cam.x - 640 / cam.z, cam.x + 640 / cam.z)
        e.y = clamp(e.y, cam.y - 315 / cam.z, cam.y + 315 / cam.z)
      }
      if (ko || hit) {
        const tier = ko ? 3 : e.tier
        if (settings.shake) {
          shake = Math.max(shake, [1.6, 4, 8, 13][tier])
          kick = (e.dir || 1) * [2, 5, 10, 16][tier]
          focus = Math.max(focus, [0, 0.009, 0.032, 0.051][tier])
        }
        flash = settings.flashes === false ? 0 : [0, 0.035, 0.115, 0.22][tier]
        if (hit) {
          const fighter = g.players[e.attacker],
            victim = g.players[e.id]
          recent[e.id] = {
            t: g.t,
            event: e,
            actors: [fighter, victim].map((p) => ({ ...p, cel: sample(p) })),
          }
        }
        if (ko && g.over) {
          final = 65
          finalDir = e.x > cam.x ? 1 : -1
          const last = recent[e.id]
          if (
            last &&
            g.t - last.t < 80 &&
            last.event.tier >= 1 &&
            settings.quality &&
            settings.shake &&
            density === 2
          )
            cut = last
        }
        if (hit) fx = fx.filter((a) => a.type !== 'hit' || a.id !== e.id || !a.ring)
      }
      if (e.type === 'spawn') {
        e.y += 10
        e.col = '#fff'
      }
      const n = ((ko ? 42 : hit ? [6, 11, 22, 32][e.tier] : 7) * density) / 2
      const col =
        ko && profile.effect
          ? ['', '#ff5400', '#4adeff'][profile.effect]
          : fighters[g.players[e.attacker ?? e.id].char].color
      if (ko || hit || density) fx.push({ ...e, life: 1, col, ring: true, hold: hit ? e.stop - 2 : 0 })
      for (let i = 0; i < (settings.quality ? n : n / 2); i++) {
        const v = Math.random() * (hit ? 7 + e.tier * 4 : ko ? 22 : 7),
          a = hit ? Math.atan2(e.vy, e.vx) + (Math.random() - 0.5) * 3.6 : Math.random() * tau
        fx.push({
          ...e,
          life: 1,
          vx: Math.cos(a) * v + (hit ? e.dir * 7 : 0),
          vy: Math.sin(a) * v - 3,
          col: i % 3 === 0 ? col : i % 3 === 1 && hit ? '#ffda48' : '#fff',
        })
      }
    }
    for (const p of g.players)
      if (!p.out && !p.respawn) {
        if ((p.dash || p.dodge || Math.abs(p.vx) > 13) && settings.quality && density && !p.freeze)
          trails.push({ ...p, k: sample(p), life: 1 })
        if (p.stun && density && !p.freeze && g.t % 3 === 0)
          fx.push({ x: p.x, y: p.y - 60, vx: 1, vy: -2, life: 1, col: '#fff', type: 'smoke' })
      }
    trails = trails.filter((a) => (a.life -= 0.18) > 0)
    fx = fx.filter((a) => {
      if (a.hold > 0) {
        a.hold--
        return true
      }
      if (!a.ring) {
        a.x += a.vx
        a.y += a.vy
        a.vy += 0.19
      }
      return (
        (a.life -=
          a.type === 'ko' ? 0.028 : a.type === 'hit' && !a.tier ? 0.116 : a.ring ? 0.063 : 0.077) > 0
      )
    })
  }
  function effects() {
    for (const e of fx) {
      const l = e.life,
        r = 1 - l
      c.save()
      c.translate(e.x, e.y)
      c.globalAlpha = l
      c.fillStyle = e.col
      if (e.ring) {
        if (e.type === 'hit' || e.type === 'ko') {
          c.save()
          const ko = e.type === 'ko',
            tier = ko ? 3 : e.tier,
            size = (ko ? 276 : [39, 65, 112, 168][tier]) * (settings.effects === 0 ? 0.56 : 1)
          c.rotate(Math.atan2(e.vy || 0, e.vx || 1))
          c.scale(size, size)
          for (let j = 0; j < 7 + tier * 2; j++) {
            c.save()
            c.rotate((j * tau) / (7 + tier * 2) + Math.sin(j) * 0.2)
            const d = (j % 3 === 0 ? 1 : 0.52) * l * (1 + 0.18 * Math.cos(j * 2.7))
            polygon(
              j % 3 === 1 ? '#fff' : j % 3 === 0 ? e.col : '#ffc033',
              r * 0.32,
              -0.115 * l,
              d + r * 0.37,
              0,
              r * 0.32,
              0.103 * l,
            )
            polygon('#fffad9', 0, -0.064 * l, d * 0.77, 0, 0, 0.087 * l)
            c.restore()
          }
          if (tier) {
            c.globalAlpha *= 0.78
            polygon('#fff', -0.86, 0.09, 0, -0.04, 1.25, -0.11, 0.36, 0.03)
            c.lineWidth = 0.024 * l
            c.strokeStyle = '#ffec92'
            c.beginPath()
            c.arc(-0.2, 0, 0.46 + 0.46 * r, -1.08, 1.08)
            c.stroke()
          }
          c.restore()
          if (e.combo > 1) label(e.combo + ' HITS', -e.dir * 84, -128 - r * 38, 36, '#ffec9c')
          c.restore()
          continue
        }
        ring(
          0,
          0,
          15 + r * (e.type === 'burst' ? 215 : 107),
          '#fff',
          7 * l,
          ['dust', 'jump', 'dash'].includes(e.type) ? 0.22 : 1,
        )
      } else if (['dust', 'smoke', 'jump'].includes(e.type)) {
        c.globalAlpha *= 0.59
        c.beginPath()
        c.arc(0, 0, 4 + r * 17, 0, tau)
        c.fill()
      } else {
        c.rotate(Math.atan2(e.vy, e.vx))
        polygon(e.col, -32 * l, 0, 0, -4 * l, 13 * l, 0, 0, 4 * l)
      }
      c.restore()
    }
  }
  function hud(g, p) {
    const n = g.players.length,
      team = g.rules.mode === '2v2'
    const color = colors[p.id],
      v = p.damage
    c.save()
    c.translate(n === 2 ? 102 + p.id * 875 : 800 + (p.id - (n - 1) / 2) * 392 - 182, 784)
    c.scale(n === 2 ? 0.94 : 0.65, n === 2 ? 0.94 : 0.72)
    if (p.out) c.globalAlpha = 0.53
    polygon('#fff', 32, -5, 553, -5, 508, 100, -13, 100)
    polygon('#0c0b17', 34, -3, 550, -3, 506, 98, -10, 98)
    polygon(color, 29, 0, 169, 0, 126, 104, -15, 104)
    c.save()
    c.beginPath()
    c.moveTo(49, -9)
    c.lineTo(189, -9)
    c.lineTo(139, 106)
    c.lineTo(-1, 106)
    c.clip()
    const key = 'face' + p.char,
      face = images[key]
    c.drawImage(
      p.palette
        ? lighting({ sheet: key, rect: [0, 0, face.width, face.height] }, p.char, p.palette, -1)
        : face,
      -3,
      -31,
      195,
      173,
    )
    c.restore()
    const name = (p.user || fighters[p.char].name).toUpperCase()
    label(name, 195, 46, 48, '#fff', 'left', 0, 174)
    label(
      v + '%',
      512,
      60,
      74 + (p.freeze && p.stun ? Math.min(p.freeze, 8) * 2 : 0),
      v >= 110 ? '#ff3e37' : v >= 80 ? '#ff8b38' : v >= 45 ? '#ffcf41' : 'white',
      'right',
      3,
      149,
    )
    for (let i = 0; i < g.rules.stocks; i++) {
      const x = 172 + i * Math.min(23, 94 / g.rules.stocks)
      polygon(
        i < p.stocks ? '#fff5dc' : '#393848',
        x,
        65,
        x + Math.min(18, 76 / g.rules.stocks),
        65,
        x + Math.min(18, 76 / g.rules.stocks) - 7,
        84,
        x - 7,
        84,
      )
    }
    c.transform(1, 0, -0.37, 1, 0, 0)
    c.fillStyle = '#fff'
    c.fillRect(299, 71, 207, 16)
    c.fillStyle = '#282639'
    c.fillRect(301, 73, 203, 12)
    c.fillStyle = p.meter === 100 ? '#ffde29' : color
    c.fillRect(301, 73, 2.03 * p.meter, 12)
    if (p.meter === 100) label('IMPACT', 404, 88, 30, '#ffec2d')
    c.restore()
    if (team) label('TEAM ' + (p.team + 1), 208 + p.id * 392, 770, 27, colors[p.team])
  }
  function draw(g, count, dev, fps) {
    const t = g.t
    c.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0)
    c.save()
    c.translate(800 + kick + Math.sin(t * 12) * shake, 450 + Math.cos(t * 7) * shake)
    c.scale(cam.z + focus, cam.z + focus)
    c.translate(-cam.x, -cam.y)
    stageId = g.rules.stage
    ground = g.platforms
    backdrop(g, t)
    for (const a of trails) sprite(a, a.k, t, a.life * 0.28, true)
    for (const p of g.players) if (!p.out && !p.respawn) player(g, p, t, dev, count)
    effects()
    if (settings.quality === 2) {
      const tint = ['#71e8ff', '#ffc1db', '#fa6e29', '#fff0ad', '#ce91ff'][g.rules.stage]
      for (let j = 0; j < 10; j++) {
        const x = ((j * 439 + t * 0.97) % 2110) - 248,
          y = 652 + ((((j * 91 - t * 0.24) % 240) + 240) % 240)
        c.fillStyle = tint + '64'
        c.save()
        c.translate(x + (800 - cam.x) * 0.18, y + (450 - cam.y) * 0.17)
        c.rotate(j + t * 0.018)
        c.beginPath()
        c.ellipse(0, 0, 3 + (j % 3), 1.3, 0, 0, tau)
        c.fill()
        c.restore()
      }
    }
    c.restore()
    if (flash > 0.01) {
      c.fillStyle = 'rgba(255,255,255,' + flash + ')'
      c.fillRect(0, 0, 1600, 900)
    }
    for (const p of g.players) {
      hud(g, p)
      if (p.out || p.respawn) continue
      let x = 800 + (p.x - cam.x) * cam.z,
        y = 450 + (p.y - 76 - cam.y) * cam.z
      if (x < 22 || x > 1578 || y < 20 || y > 880) {
        x = clamp(x, 55, 1545)
        y = clamp(y, 62, 733)
        ring(x, y, 39, colors[p.id], 9)
        c.drawImage(images['face' + p.char], x - 26, y - 26, 52, 52)
      }
    }
    c.shadowBlur = 14
    c.shadowColor = '#080819'
    label(
      g.training
        ? 'TRAINING'
        : g.rules.minutes
          ? clock(Math.ceil((g.rules.minutes * 3600 - t) / 60))
          : clock(t / 60),
      800,
      82,
      82,
    )
    c.shadowBlur = 0
    if (count > 0)
      label(
        count > 30 ? String(Math.ceil((count - 30) / 41)) : 'FIGHT!',
        800,
        428,
        160 + (count % 41) * 1.6,
        '#fff',
        'center',
        16,
      )
    if (cut && final > 45) {
      // A confirmed finishing blow gets a short held drawing using the exact contact poses.
      const k = (65 - final) / 20,
        dir = cut.event.dir
      c.save()
      c.translate(800, 431)
      c.rotate(-0.07 * dir)
      c.beginPath()
      c.rect(-920, -272, 1840, 544)
      c.clip()
      c.fillStyle = '#140f21'
      c.fillRect(-920, -272, 1840, 544)
      const tone = fighters[cut.actors[0].char].color
      for (let j = 0; j < 52; j++) {
        const y = Math.sin(j * 12.23) * 277,
          x = (j % 2 ? -1 : 1) * (165 + ((j * 83) % 550) + k * 127)
        polygon(j % 3 ? tone : '#ffd972', x, y, x * 4, y - 15, x * 4, y + 12)
      }
      c.fillStyle = '#fff5db'
      c.fillRect(-920, -272, 1840, 8)
      c.fillRect(-920, 264, 1840, 8)
      c.scale(3.12 + k * 0.43, 3.12 + k * 0.43)
      for (const [index, p] of cut.actors.entries()) {
        sprite(
          {
            ...p,
            freeze: 0,
            x: p.x - cut.event.x + dir * (index ? 29 * k * k : 0),
            y: p.y - cut.event.y - 25 - k * k * index * 14,
          },
          p.cel,
          t,
          1,
          true,
        )
      }
      c.save()
      c.translate(0, -25)
      for (let j = 0; j < 10; j++) {
        const d = (j % 2 ? 54 : 108) * (1 - k * 0.77)
        polygon(j % 2 ? '#ffcd42' : '#fffbe8', 0, -4, d, 0, 0, 4)
        c.rotate(tau / 10)
      }
      c.restore()
      c.restore()
    } else if (g.over) {
      const k = 1 - final / (cut ? 45 : 65)
      if (final && settings.effects !== 0) {
        c.save()
        const vignette = c.createRadialGradient(800, 420, 220, 800, 420, 940)
        vignette.addColorStop(0, '#1c112100')
        vignette.addColorStop(1, '#130820cf')
        c.fillStyle = vignette
        c.fillRect(0, 0, 1600, 900)
        c.translate(800, 440)
        c.scale(finalDir, 1)
        c.rotate(-0.08)
        const dx = settings.shake ? Math.max(0, 1 - k * 6) * 1650 : 0
        for (let i = 0; i < 33; i++) {
          const y = Math.sin(i * 12.23) * 480
          const x = (i % 2 ? -1 : 1) * (360 + ((i * 83) % 400))
          polygon(i % 2 ? '#fff4c04a' : '#ff593250', x - dx, y, x * 2 - dx, y - 13, x * 2 - dx, y + 8)
        }
        polygon('#ff3528', -1040 - dx, 65, 356 - dx, -105, 218 - dx, 55, -356 - dx, 112)
        polygon('#120e20', -390 - dx, 90, -241 - dx, -91, 405 - dx, -91, 262 - dx, 90)
        c.restore()
      }
      if (!final || k > 0.08 || !settings.shake)
        label(
          final ? 'K.O.!' : 'TIME!',
          800,
          503,
          185 + (settings.shake ? Math.max(0, 1 - k * 4) * 90 : 0),
          '#fff3da',
          'center',
          17,
        )
    }
    if (dev?.fps) label(Math.round(fps) + ' FPS', 100, 55, 32)
  }
  function outro(g, remaining) {
    if (final) final = remaining
    if (remaining % 3 === 0) update({ ...g, events: [] })
  }
  return { draw, update, reset, outro }
}
