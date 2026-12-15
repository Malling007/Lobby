import { settings } from './profile.js'
let ctx,
  noise,
  bus,
  filter,
  duck,
  master,
  scene = 'opening',
  active = '',
  started = 0,
  layer,
  urgent = false,
  paused = false
let sources = []
const buffers = new Map()
function load(key) {
  if (!buffers.has(key))
    buffers.set(
      key,
      fetch('art/' + key + '.mp3')
        .then((r) => {
          if (!r.ok) throw Error(key)
          return r.arrayBuffer()
        })
        .then((a) => ctx.decodeAudioData(a))
        .catch(() => null),
    )
  return buffers.get(key)
}
function mix() {
  if (!ctx) return
  bus.gain.setTargetAtTime(settings.music * 0.007 * (paused ? 0.21 : 1), ctx.currentTime, 0.045)
  if (active === scene || !settings.music) return
  const target = (active = scene)
  layer = null
  for (const [src, gain] of sources) {
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.047)
    src.stop(ctx.currentTime + 0.24)
  }
  sources = []
  if (!target) return
  const keys = target === 'fight' ? ['fight', 'overtime'] : [target]
  Promise.all(keys.map(load)).then((list) => {
    if (target !== active || sources.length) return
    started = ctx.currentTime + 0.025
    list.forEach((buffer, i) => {
      if (!buffer) return
      const src = ctx.createBufferSource(),
        gain = ctx.createGain()
      src.buffer = buffer
      src.loop = target !== 'victory'
      // Fixed MP3 encoder and decoder delay. Both stems start on the same sample.
      src.loopStart = 1105 / 32000
      src.loopEnd = src.loopStart + (target === 'opening' ? 25.6 : 102.4)
      gain.gain.value = i ? Number(urgent) : 1
      if (i) layer = gain.gain
      src.connect(gain).connect(filter)
      src.start(started, src.loopStart)
      sources.push([src, gain])
    })
  })
}
export function audioPage(page, count = 0) {
  paused = page === 'pause' || (paused && ['controls', 'settings'].includes(page))
  if (!paused)
    scene = ['play', 'netPlay'].includes(page)
      ? count
        ? ''
        : 'fight'
      : ['results', 'netResults'].includes(page)
        ? 'victory'
        : 'opening'
  if (ctx) {
    filter.frequency.setTargetAtTime(
      paused ? 850 : page === 'select' ? 5200 : 17000,
      ctx.currentTime,
      0.15,
    )
    if (scene !== 'fight') urgent = false
    if (
      (page === 'select' || page === 'arena' || page === 'play' || page === 'netPlay') &&
      settings.music
    ) {
      load('fight')
      load('overtime')
      load('victory')
    }
    mix()
  }
}
export function music(g) {
  if (g.over) {
    if (scene) {
      scene = ''
      mix()
    }
    return
  }
  if (scene !== 'fight') {
    scene = 'fight'
    mix()
  }
  const next = !g.training && g.players.some((p) => p.stocks === 1 && !p.out)
  if (next === urgent) return
  urgent = next
  if (layer) {
    const bar = started + Math.ceil((ctx.currentTime - started) / 1.6) * 1.6
    layer.cancelScheduledValues(ctx.currentTime)
    layer.setTargetAtTime(Number(next), bar, 0.1)
  }
}
function dip(volume, time) {
  if (!ctx) return
  const now = ctx.currentTime
  duck.gain.cancelScheduledValues(now)
  duck.gain.setTargetAtTime(volume, now, 0.008)
  duck.gain.setTargetAtTime(1, now + time, 0.092)
}
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createDynamicsCompressor()
    master.threshold.value = -7
    master.ratio.value = 8
    master.attack.value = 0.002
    master.release.value = 0.13
    bus = ctx.createGain()
    duck = ctx.createGain()
    filter = ctx.createBiquadFilter()
    filter.frequency.value = 17000
    filter.connect(duck).connect(bus).connect(master).connect(ctx.destination)
    mix()
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.9, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
}
function tone(hz, end, time, level, type = 'sine', delay = 0) {
  if (!ctx || ctx.state !== 'running') return
  const gain = ctx.createGain(),
    start = ctx.currentTime + delay,
    vol = (level * settings.sfx) / 100
  if (!vol) return
  const n = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
  if (type === 'noise') {
    n.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(hz, start)
    filter.frequency.exponentialRampToValueAtTime(end, start + time)
    n.connect(filter).connect(gain)
  } else {
    n.type = type
    n.frequency.setValueAtTime(hz, start)
    n.frequency.exponentialRampToValueAtTime(end, start + time)
    n.connect(gain)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(vol, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + time)
  gain.connect(master)
  if (type === 'noise') n.start(start, Math.random() * 0.23)
  else n.start(start)
  n.stop(start + time + 0.015)
}
export function sound(e, char = 0) {
  const pitch = [1, 0.66, 1.42, 1.17][e.source ?? char] * (0.955 + Math.random() * 0.09)
  switch (e.type || e) {
    case 'select':
      tone(470, 810, 0.09, 0.13, 'triangle')
      tone(1020, 1050, 0.1, 0.08, 'sine', 0.04)
      break
    case 'tick':
      tone(610, 540, 0.21, 0.23)
      break
    case 'step':
    case 'dust':
      tone(900 * pitch, 150, 0.088, 0.11, 'noise')
      tone(122 * pitch, 51, 0.1, char === 1 ? 0.2 : 0.068)
      break
    case 'charge':
      tone(130, 386, 0.31, 0.09, 'triangle')
      tone(690, 3500, 0.25, 0.091, 'noise')
      break
    case 'full':
      tone(740, 1480, 0.21, 0.115)
      tone(1110, 2220, 0.23, 0.09, 'sine', 0.04)
      break
    case 'focus':
      dip(0.24, 0.28)
      tone(230, 49, 0.38, 0.28, 'triangle')
      tone(210, 8500, 0.43, 0.32, 'noise')
      break
    case 'go':
    case 'burst':
    case 'ko':
      dip(0.15, 0.26)
      tone(91, 27, 0.68, 0.39, 'sine', 0.072)
      tone(350, 41, 0.5, 0.5)
      tone(5000, 180, 0.38, 0.27, 'noise')
      tone(900, 65, 0.4, 0.1, 'sawtooth')
      break
    case 'jump':
      tone(1200, 300, 0.12, 0.17, 'noise')
      tone(140, 72, 0.084, 0.12)
      break
    case 'blink':
      tone(190 * pitch, 460 * pitch, 0.14, 0.08, 'triangle')
      break
    case 'dash':
    case 'swing':
      tone(430, 4400 * pitch, e.strong ? 0.21 : 0.11, e.strong ? 0.31 : 0.15, 'noise')
      if (char === 1) tone(760, 156, 0.21, 0.085, 'sawtooth')
      if (char === 2) tone(450, 1540, 0.22, 0.07)
      if (char === 3) tone(6500, 970, 0.19, 0.15, 'noise', 0.025)
      tone(260 * pitch, 61, 0.19, 0.09, 'triangle')
      break
    case 'hit': {
      const tier = e.tier ?? 0,
        length = [0.13, 0.205, 0.32, 0.49][tier],
        weight = 0.28 + tier * 0.083
      dip([0.8, 0.58, 0.35, 0.19][tier], length * 0.52)
      tone(8500 * pitch, 1150, 0.043, weight + 0.12, 'noise')
      tone(1620 * pitch, 125, length, 0.42, 'noise', 0.009)
      tone(239 * pitch, 44, length, weight)
      tone(520 * pitch, 115, 0.064, 0.13, 'triangle', 0.005)
      if (tier) tone(101, 28, length + 0.09, 0.23, 'sine', 0.023)
      if (tier >= 2) {
        tone(4100, 79, length + 0.14, 0.29, 'noise', 0.028)
        tone(176, 44, length, 0.14, 'sawtooth', 0.015)
      }
      if (e.move === 'upper') {
        tone(74, 31, 0.38, 0.26, 'triangle', 0.046)
        tone(440, 193, 0.115, 0.09, 'sawtooth', 0.034)
      }
      if (e.move === 'burst')
        for (const [i, n] of [739, 1108, 1479].entries())
          tone(n, n * 0.92, 0.29, 0.092, 'sine', i * 0.018)
      if (e.move === 'roundhouse') {
        tone(2100, 7700, 0.14, 0.18, 'noise')
        tone(341, 65, 0.19, 0.2, 'triangle', 0.021)
      }
      if (e.target === 1) for (const hz of [773, 1295, 2060]) tone(hz, hz * 0.92, 0.29, 0.071)
      if (e.source === 2) tone(1720, 300, 0.26, 0.137, 'triangle')
      if (e.source === 3) tone(4200, 600, 0.18, 0.2, 'noise', 0.04)
      break
    }
    case 'end':
      dip(0.5, 0.065)
      break
  }
}
