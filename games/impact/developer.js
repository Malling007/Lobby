import { fighters, stages } from './roster.js'
import { clips } from './animation.js'
import { loadArt } from './render.js'
import { platforms } from './engine.js'
import { save } from './profile.js'
export async function install({ get, sim, begin, view, rules, slots, developer }) {
  const sdk = window.Lobby
  if (!(await sdk.hasDeveloperAccess())) return
  const dev = {
    all: !developer.fresh,
    boxes: false,
    vector: false,
    fps: false,
    frozen: false,
    slow: false,
    infinite: false,
    full: false,
    frame: 0,
    sheet: null,
  }
  const toggles = {
    all: 'All cosmetics',
    boxes: 'Hit and hurt circles',
    vector: 'Knockback vectors',
    fps: 'FPS',
    frozen: 'Freeze simulation',
    slow: 'Slow motion',
    infinite: 'Infinite stocks',
    full: 'Infinite Impact',
  }
  function menu(id, label, values) {
    return {
      id,
      label,
      options: values.map((label, i) => ({ label, id: String(i) })),
      actions: ['Apply'],
    }
  }
  const behavior = ['Stand', 'Jump', 'Guard', 'Fight']
  await sdk.registerDeveloperControls(async (command) => {
    const g = get()
    if (command) {
      const { id, value } = command
      if (Object.hasOwn(toggles, id) && typeof value === 'boolean') dev[id] = value
      if (g) {
        if (id === 'clip' && Number.isInteger(+value)) {
          dev.sheet = clips[+value - 1] || null
          if (typeof Image !== 'undefined') loadArt()
        }
        if (id === 'frame' && Number.isInteger(value) && value >= 0 && value < 16) dev.frame = value
        if (id === 'step' && dev.sheet) dev.frame = (dev.frame + 1) % 16
        if (id === 'step' && !dev.sheet && dev.frozen && !g.over) {
          sim()
          view.draw(g, 0, dev, 0)
        }
        if (id === 'restart') begin()
        if (id === 'stage' && stages[value] && Number.isInteger(+value)) {
          rules.stage = g.rules.stage = +value
          if (typeof Image !== 'undefined') loadArt(g)
          g.platforms = platforms(+value, g.t)
          g.players.forEach((p) => (p.ground = -1))
        }
        if (id === 'behavior' && behavior[value] && Number.isInteger(+value))
          g.behavior = behavior[value]
        for (const p of g.players) {
          if (id === 'damage' + p.id && Number.isInteger(value))
            p.damage = Math.max(0, Math.min(999, value))
          if (id === 'char' + p.id && fighters[value] && Number.isInteger(+value)) {
            p.char = slots[p.id].char = g.rules.slots[p.id].char = +value
            if (typeof Image !== 'undefined') loadArt(g)
            p.attack = null
          }
        }
      }
      if (!(await save())) throw Error('Test save failed')
    }
    return [
      ...Object.entries(toggles).map(([id, label]) => ({ id, label, value: dev[id] })),
      menu('clip', 'Preview P1 animation', ['Live', ...clips]),
      { id: 'frame', label: 'Drawing', value: dev.frame, min: 0, max: 15 },
      { id: 'step', label: 'Advance one frame' },
      { id: 'restart', label: 'Restart match' },
      menu('stage', 'Arena', stages),
      menu('behavior', 'CPU behavior', behavior),
      ...(g?.players || []).flatMap((p) => [
        { id: 'damage' + p.id, label: 'P' + (p.id + 1) + ' damage', value: p.damage, min: 0, max: 999 },
        menu(
          'char' + p.id,
          'P' + (p.id + 1) + ' fighter',
          fighters.map((f) => f.name),
        ),
      ]),
    ]
  })
  return dev
}
