import { create, tick } from './engine.js'
import { fighters, stages, colors, levels, layouts, padLayout, actions } from './roster.js'
import { renderer, clock, loadArt, winnerFrame, colorPortrait } from './render.js'
import { listen, read, clear, activePad, keyName, pads } from './input.js'
import { sound, music, unlock, audioPage } from './sound.js'
import {
  profile,
  level,
  save,
  settings,
  connect,
  tracking,
  user,
  record,
  developer,
  unlocked,
} from './profile.js'

const ui = document.querySelector('#ui'),
  stage = document.querySelector('main'),
  canvas = document.querySelector('canvas')
const view = renderer(canvas, settings, profile)
const rules = { mode: '1v1', stage: 0, level: 1, damage: 1, minutes: 3, stocks: 3, friendly: false }
const locked = new Set()
const slots = fighters.map((f, i) => ({ char: i, palette: 0, team: i % 2, cpu: i > 0, pad: -1 }))
let page = 'loading',
  g,
  dev,
  count = 0,
  finish = 0,
  xp = 0,
  active = 0,
  players = 2,
  from = 'home',
  bind = null,
  keySlot = 0,
  editPad = false
let last = 0,
  fps = 60,
  acc = 0,
  victoryStart = 0,
  behavior = 'Stand'
let net
const room = { char: 0, size: 2, stage: 0, stocks: 3 }
function roomPage() {
  const fieldRoom = (name, key, values, v) => field(name, v, (d) => cycle(room, key, values, d))
  return (
    heading('Network play') +
    '<div class="columns"><div><h2>Fighter</h2>' +
    fieldRoom('Character', 'char', [0, 1, 2, 3], fighters[room.char].name) +
    fieldRoom('Players', 'size', [2, 3, 4], room.size === 2 ? '1v1' : room.size + ' FFA') +
    fieldRoom('Private stage', 'stage', [0, 1, 2, 3, 4], stages[room.stage]) +
    fieldRoom('Private stocks', 'stocks', [1, 2, 3], room.stocks) +
    '<p>Quick match uses three stocks on Neon Heights. Each player uses their first control layout.</p></div><div><h2>Connect</h2>' +
    btn('Quick match', () => net.connect({ ...room, type: 'queue' }), 'field') +
    btn('Create room', () => net.connect({ ...room, type: 'host' }), 'field') +
    btn(
      'Join room',
      () => {
        const key = prompt('Enter the six-character room code')
        if (key) net.connect({ ...room, type: 'join', room: key.trim().toUpperCase() })
      },
      'field',
    ) +
    '<p>' +
    esc(net.status) +
    '</p></div></div>' +
    back()
  )
}
const buttons = new Map()
const list = () => slots.slice(0, players)
const esc = (s) => String(s).replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';')
const wrap = (v, n) => ((v % n) + n) % n
const who = (i) => (slots[i].cpu ? 'CPU' + (players > 2 ? ' ' + (i + 1) : '') : 'P' + (i + 1))
const primary = (text, action, cl = '') => btn(text, action, 'primary ' + cl)
function btn(text, action, cl = '', attrs = '') {
  const index = buttons.size
  buttons.set(index, action)
  return '<button data-id="' + index + '" class="' + cl + '" ' + attrs + '>' + text + '</button>'
}
function resize() {
  stage.style.transform = 'scale(' + Math.min(innerWidth / 1600, innerHeight / 900) + ')'
  const w = [960, 1280, Math.min(2240, Math.max(1600, Math.round(innerWidth * devicePixelRatio)))][
    settings.quality
  ]
  if (canvas.width !== w) {
    canvas.width = w
    canvas.height = Math.round((w * 9) / 16)
  }
}
addEventListener('resize', resize)
const logo = '<img class="logo" src="art/impact.svg" alt="IMPACT">'
const heading = (s) => '<header>' + logo + '<h1>' + s + '</h1></header>'
const hint = (key, name) => '<kbd>' + key + '</kbd> ' + name
const back = () => btn(hint(activePad ? 'B' : 'Esc', 'Back'), goBack, 'back')
const field = (s, v, fn) => btn('<span>' + s + '</span><b>‹ &nbsp;' + v + '&nbsp; ›</b>', fn, 'field')
const skin = (n) => 'filter:hue-rotate(' + n * 95 + 'deg)'
const next = (obj, k, values, d) => (obj[k] = values[wrap(values.indexOf(obj[k]) + d, values.length)])
const scene = (a = 0, b = 1) =>
  '<div class="slash red"></div><div class="slash blue"></div>' +
  [a, b]
    .map(
      (p, i) =>
        '<div class="hero side' +
        i +
        '"><img class="bust flip' +
        (p % 2 === i ? 0 : 1) +
        '" src="art/bust' +
        p +
        '.webp" alt=""></div>',
    )
    .join('')
function go(to, focus) {
  page = to
  audioPage(to, to === 'play' ? count : to === 'netPlay' ? 1 : 0)
  if (to === 'arena') loadArt({ players: list(), rules })
  if (to === 'results' || to === 'netResults') victoryStart = performance.now()
  buttons.clear()
  clear()
  const markup = pages[to]()
  ui.className = to
  ui.innerHTML = markup
  if (to === 'select') {
    for (const img of ui.querySelectorAll('[data-palette]')) {
      if (+img.dataset.palette) colorPortrait(img, +img.dataset.fighter, +img.dataset.palette)
    }
  }
  if (to === 'play' || to === 'netPlay') return
  const target = focus == null ? null : ui.querySelector('[data-id="' + focus + '"]')
  const el =
    target || ui.querySelector('.default') || ui.querySelector('.primary') || ui.querySelector('button')
  el?.focus({ preventScroll: true })
}
function refresh() {
  go(page, document.activeElement?.dataset.id)
}
function goBack() {
  if (bind) {
    bind = null
    refresh()
    return
  }
  switch (page) {
    case 'netPlay':
    case 'waiting':
    case 'netResults':
      net.leave()
      go('rooms')
      break
    case 'rooms':
      net.leave()
      go('home')
      break
    case 'play':
      if (!finish) {
        tracking.pause(true)
        go('pause')
      }
      break
    case 'pause':
      resume()
      break
    case 'profile':
      save()
      go('home')
      break
    case 'settings':
      save()
      go(from)
      break
    case 'controls':
      save()
      go('settings')
      break
    case 'arena':
    case 'rules':
    case 'results':
      go('select')
      break
    case 'home':
      break
    default:
      go('home')
  }
}
function setup(mode) {
  locked.clear()
  rules.mode = mode
  players = ['1v1', 'Training'].includes(mode) ? 2 : 4
  active = 0
  if (mode === 'Training') {
    slots[0].cpu = false
    slots[1].cpu = true
    behavior = 'Stand'
  }
  if (mode === '2v2') slots.forEach((s, i) => (s.team = i % 2))
  if (activePad && pads().some(Boolean)) slots[0].pad = pads().findIndex(Boolean)
  go('select')
}
function settingsPage() {
  from = page
  go('settings')
}
function full() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
function choose(i, n) {
  active = i
  locked.delete(i)
  slots[i].char = n
  const used = list()
    .filter((s, j) => j !== i && s.char === n)
    .map((s) => s.palette)
  slots[i].palette = [0, 1, 2, 3].find((v) => !used.includes(v)) ?? 0
  go('select')
}
function preview(i, side) {
  const p = slots[i],
    f = fighters[p.char]
  return (
    '<div class="hero side' +
    side +
    '"><img class="bust flip' +
    (p.char % 2 === side ? 0 : 1) +
    '" src="art/bust' +
    p.char +
    '.webp" data-fighter="' +
    p.char +
    '" data-palette="' +
    p.palette +
    '" style="' +
    skin(p.palette) +
    '" alt=""></div>' +
    '<div class="plate side' +
    side +
    '" style="--p:' +
    colors[i] +
    '">' +
    btn(
      who(i) + ' <small>↔</small>',
      () => {
        active = i
        locked.delete(i)
        if (rules.mode !== 'Training') p.cpu = !p.cpu
        go('select')
      },
      'player',
      'aria-label="Switch player ' + (i + 1) + ' CPU"',
    ) +
    btn(
      f.name,
      () => {
        active = i
        go('select')
      },
      'name',
    ) +
    btn(
      '◈ ' + ['Original', 'Remix', 'Volt', 'Ghost'][p.palette],
      (d) => {
        active = i
        next(p, 'palette', unlocked(1, dev) ? [0, 1, 2, 3] : [0, 1, 2], d)
        refresh()
      },
      'palette',
    ) +
    '</div>'
  )
}
function playerSelect() {
  const a = active % 2 === 0 ? active : active - 1,
    b = (a + 1) % players,
    info = fighters[slots[active].char]
  const thumbs = fighters
    .map((f, i) => {
      const ids = list().flatMap((p, j) => (p.char === i ? [j] : []))
      const marks = ids.map((j) => '<i style="background:' + colors[j] + '">' + who(j) + '</i>').join('')
      const selected = ids.includes(active)
      return btn(
        '<img src="art/face' + i + '.webp" alt="' + f.name + '">' + marks,
        () => choose(active, i),
        'thumb ' + (selected ? 'picked' : ''),
        'style="--p:' + (ids.length ? colors[selected ? active : ids[0]] : '#111') + '"',
      )
    })
    .join('')
  return (
    '<div class="slash red"></div><div class="slash blue"></div>' +
    preview(a, 0) +
    preview(b, 1) +
    heading('Select fighter') +
    btn(rules.mode, () => go('mode'), 'modeTag') +
    '<nav class="tabs">' +
    list()
      .map((p, i) =>
        btn(
          who(i) + (locked.has(i) ? ' ✓' : ''),
          () => {
            active = i
            go('select')
          },
          active === i ? 'on' : '',
          'style="--p:' + colors[i] + '" aria-label="Select slot ' + (i + 1) + '"',
        ),
      )
      .join('') +
    '</nav>' +
    '<div class="grid">' +
    thumbs +
    '</div>' +
    '<div class="skill"><strong>' +
    info.skill +
    '</strong> ' +
    info.desc +
    '<div>' +
    ['Speed', 'Power', 'Weight']
      .map((k, i) => k + ' <meter min="0" max="5" value="' + info.stats[i] + '"></meter>')
      .join('') +
    '</div></div>' +
    primary('Ready <em>››</em>', () => go('arena'), 'ready') +
    back() +
    btn('Match rules &nbsp;›', () => go('rules'), 'corner')
  )
}
function cycle(obj, k, values, d) {
  next(obj, k, values, d)
  refresh()
}
function device(i, d) {
  const p = slots[i]
  const all = [-2, -1, ...pads().flatMap((v, n) => (v ? [n] : []))].filter(
    (n) => n < 0 || !list().some((s, j) => i !== j && !s.cpu && s.pad === n),
  )
  const index = all.indexOf(p.cpu ? -2 : p.pad)
  const id = all[wrap(index + d, all.length)]
  p.cpu = id === -2
  p.pad = p.cpu ? -1 : id
  refresh()
}
function rulePage() {
  const fieldRule = (s, k, values, v) => field(s, v ?? rules[k], (d) => cycle(rules, k, values, d))
  const training = rules.mode === 'Training'
  return (
    heading('Match rules') +
    '<div class="columns"><div><h2>Battle</h2>' +
    (training
      ? '<p>Unlimited stocks and time</p>'
      : fieldRule('Stocks', 'stocks', [1, 2, 3, 4, 5, 6, 7, 8, 9]) +
        fieldRule(
          'Time',
          'minutes',
          [0, 1, 2, 3, 5, 8, 10],
          rules.minutes ? rules.minutes + ' min' : 'Unlimited',
        )) +
    fieldRule('CPU', 'level', [0, 1, 2, 3], levels[rules.level]) +
    fieldRule('Damage', 'damage', [0.5, 0.75, 1, 1.25, 1.5, 2], rules.damage * 100 + '%') +
    (rules.mode === '2v2'
      ? fieldRule('Friendly fire', 'friendly', [true, false], rules.friendly ? 'On' : 'Off')
      : '') +
    '</div><div><h2>Players</h2>' +
    list()
      .map(
        (p, i) =>
          '<div class="row">' +
          field(
            'P' + (i + 1) + ' • ' + fighters[p.char].name,
            p.cpu ? 'CPU' : p.pad >= 0 ? 'Pad ' + (p.pad + 1) : 'Keys ' + (i + 1),
            (d) => device(i, d),
          ) +
          (rules.mode === '2v2'
            ? btn(
                'Team ' + (p.team + 1),
                () => {
                  const q =
                    list().find((q, j) => q.team !== p.team && j > i) ||
                    list().find((q) => q.team !== p.team)
                  q.team = p.team
                  p.team = 1 - p.team
                  refresh()
                },
                'team',
              )
            : '') +
          '</div>',
      )
      .join('') +
    (rules.mode === 'Free for all'
      ? field('Fighters', players, (d) => {
          players = players === 4 ? 3 : 4
          active = 0
          refresh()
        })
      : '') +
    '</div></div>' +
    primary('Done', () => go('select'), 'ready') +
    back()
  )
}
function arenaPage() {
  return (
    heading('Select arena') +
    '<div class="arenas">' +
    stages
      .map((s, i) =>
        btn(
          '<img src="art/stage' + i + '.webp" alt=""><b>' + s + '</b>',
          () => {
            rules.stage = i
            go('arena')
          },
          'arenaCard ' + (rules.stage === i ? 'chosen' : ''),
        ),
      )
      .join('') +
    '</div>' +
    '<div class="summary">' +
    (rules.mode === 'Training'
      ? 'Practice'
      : rules.stocks +
        ' stocks &nbsp; / &nbsp; ' +
        (rules.minutes ? rules.minutes + ' min' : 'No limit')) +
    ' &nbsp; / &nbsp; ' +
    levels[rules.level] +
    ' CPU</div>' +
    primary('Fight <em>››</em>', begin, 'ready') +
    back() +
    btn('Match rules &nbsp;›', () => go('rules'), 'corner')
  )
}
function begin() {
  g = create(
    { ...rules, slots: list().map((p, i) => ({ ...p, user: i === 0 && !p.cpu ? user : '' })) },
    Math.floor(Math.random() * 4294967296),
  )
  loadArt(g)
  if (g.training) g.behavior = behavior
  count = g.training ? 0 : 153
  finish = 0
  acc = 0
  view.reset()
  tracking.start()
  go('play')
  sound('tick')
}
function resume() {
  tracking.pause(false)
  go('play')
}
function leave(to) {
  tracking.end()
  go(to)
}
function result(online = false) {
  const w = g.players[g.order[0]],
    f = fighters[w.char],
    team = g.rules.mode === '2v2'
  const winner = g.draw ? 'Draw' : team ? 'Team ' + (w.team + 1) + ' wins' : f.name + ' wins'
  return (
    '<div class="slash red"></div><div class="hero side0 victory v' +
    profile.victory +
    '">' +
    (!g.draw ? '<canvas id="win" hidden width="590" height="710"></canvas>' : '') +
    ('<img class="bust flip' +
      (w.char % 2) +
      '" style="' +
      skin(w.palette) +
      '" src="art/bust' +
      w.char +
      '.webp" alt="">') +
    '</div>' +
    logo +
    '<div class="resultsBox"><h1>' +
    winner +
    '</h1><p>' +
    stages[g.rules.stage] +
    ' &nbsp; / &nbsp; ' +
    clock(Math.round(g.t / 60)) +
    ' &nbsp; / &nbsp; +' +
    xp +
    ' XP</p>' +
    '<table><thead><tr><th>Place</th><th>Fighter</th><th>KOs</th><th>Falls</th><th>Dealt</th><th>Taken</th></tr></thead><tbody>' +
    g.order
      .map((id, i) => {
        const p = g.players[id]
        return (
          '<tr><td>' +
          (g.draw ? '=' : team ? (g.winners.includes(id) ? 1 : 2) : i + 1) +
          '</td><td>' +
          (online ? 'P' + (id + 1) : who(id)) +
          ' • ' +
          fighters[p.char].name +
          '</td><td>' +
          p.ko +
          '</td><td>' +
          p.falls +
          '</td><td>' +
          p.dealt +
          '%</td><td>' +
          p.taken +
          '%</td></tr>'
        )
      })
      .join('') +
    '</tbody></table><div class="choices">' +
    (online
      ? primary('Rematch ' + (net.votes || 0) + ' / ' + g.players.length, () =>
          net.send({ rematch: true }),
        ) + btn('Leave room', goBack)
      : primary('Rematch', begin) +
        btn('Select fighter', () => go('select')) +
        btn('Main menu', () => go('home'))) +
    '</div></div>'
  )
}
function trainingBar() {
  return (
    '<div class="training">' +
    btn('CPU • ' + behavior, (d) => {
      const values = ['Stand', 'Jump', 'Guard', 'Fight']
      behavior = values[wrap(values.indexOf(behavior) + d, 4)]
      g.behavior = behavior
      refresh()
    }) +
    btn('Reset', () => {
      tracking.end()
      begin()
    }) +
    '<span id="combo"></span></div>'
  )
}
function pausePage() {
  const hints = (activePad ? settings.pads : settings.keys)[0].map(keyName)
  return (
    '<div class="shade"></div><div class="pauseBox"><h1>Paused</h1><div class="choices">' +
    primary('Resume', resume) +
    btn('Restart', () => {
      tracking.end()
      begin()
    }) +
    btn('Settings', settingsPage) +
    btn('Select fighter', () => leave('select')) +
    btn('Main menu', () => leave('home')) +
    '</div></div>' +
    '<div class="guide"><h2>How to play</h2><p>Launch rivals beyond the arena. Higher damage sends them farther.</p>' +
    [
      ['Move', 0, 1],
      ['Jump twice', 2],
      ['Drop / fast fall', 3],
      ['Light / combo ×3', 4],
      ['Hold to charge', 5],
      ['Special', 6],
      ['Recover', 2, 6],
      ['Dodge', 7],
      ['Impact', 8],
    ]
      .map(([k, ...ids]) => '<div>' + k + '<b>' + ids.map((i) => hints[i]).join(' + ') + '</b></div>')
      .join('') +
    '<p>Full Impact attacks, breaks hitstun or gives one more recovery in the air.</p></div>'
  )
}
function controlPage() {
  const layout = (editPad ? settings.pads : settings.keys)[keySlot]
  return (
    heading('Controls') +
    '<div class="columns"><div><h2>Assignment</h2>' +
    field('Player', keySlot + 1, (d) => {
      keySlot = wrap(keySlot + d, 4)
      refresh()
    }) +
    field('Device', editPad ? 'Controller' : 'Keyboard', () => {
      editPad = !editPad
      refresh()
    }) +
    btn(
      'Restore defaults',
      () => {
        ;(editPad ? settings.pads : settings.keys)[keySlot] = (
          editPad ? padLayout : layouts[keySlot]
        ).slice()
        refresh()
      },
      'field',
    ) +
    '<p>' +
    (bind
      ? 'Press a ' + (editPad ? 'controller button' : 'key') + ' for ' + actions[bind.j] + '.'
      : 'Select an action to rebind it. Assign controllers in Match rules.') +
    '</p></div>' +
    '<div class="bindings">' +
    actions
      .map((k, j) =>
        btn(
          k + '<b>' + esc(keyName(layout[j])) + '</b>',
          () => {
            bind = { j, layout }
            refresh()
          },
          bind?.j === j ? 'waiting' : '',
        ),
      )
      .join('') +
    '</div></div>' +
    back() +
    primary('Done', goBack, 'ready')
  )
}
function profilePage() {
  const t = profile.total
  const fav = profile.roster.reduce((a, b, i) => (b.matches > profile.roster[a].matches ? i : a), 0)
  const stat = (l, v) => '<div>' + l + '<b>' + v + '</b></div>'
  const cosmet = (k, l, opts) =>
    field(l, opts[profile[k]], (d) =>
      cycle(
        profile,
        k,
        [0, 1, 2].filter((v) => unlocked(v, dev)),
        d,
      ),
    )
  return (
    heading('Fighter record') +
    '<div class="columns"><div class="record"><h2>' +
    esc(user || 'Player 1') +
    ' • LV ' +
    level(t.xp) +
    '</h2>' +
    stat('Matches', t.matches) +
    stat('Wins / losses', t.wins + ' / ' + t.losses) +
    stat('Win rate', (t.matches ? Math.round((t.wins * 100) / t.matches) : 0) + '%') +
    stat('Knockouts', t.knockouts) +
    stat('Damage', t.damage + '%') +
    stat('Playtime', clock(t.seconds)) +
    stat('Favorite', t.matches ? fighters[fav].name : 'None') +
    '</div><div><h2>Mastery • ' +
    t.xp +
    ' XP</h2><div class="mastery">' +
    profile.roster
      .map(
        (p, i) =>
          '<div><img src="art/face' +
          i +
          '.webp" alt="' +
          fighters[i].name +
          '">LV ' +
          level(p.xp) +
          '</div>',
      )
      .join('') +
    '</div>' +
    cosmet('title', 'Title', ['Rookie', 'Contender', 'Headliner']) +
    cosmet('effect', 'KO effect', ['Flash', 'Fire', 'Ice']) +
    cosmet('victory', 'Victory', ['Bounce', 'Rush', 'Zoom']) +
    '<p>Cosmetics unlock at 300 and 600 XP.</p></div></div>' +
    btn(
      hint('Esc', 'Back'),
      () => {
        save()
        go('home')
      },
      'back',
    )
  )
}
const pages = {
  rooms: roomPage,
  waiting: () => heading('Network play') + '<h1 class="waitText">' + esc(net.status) + '</h1>' + back(),
  netPlay: () => btn('P' + (net.id + 1) + ' • Leave', goBack, 'pauseBtn'),
  netResults: () => result(true),
  home: () =>
    scene() +
    '<div class="title"><img src="art/impact.svg" alt="IMPACT"><div class="choices">' +
    primary('Play <em>››</em>', () => setup('1v1')) +
    btn('Game modes', () => go('mode')) +
    btn('Training', () => setup('Training')) +
    btn('Settings', settingsPage) +
    (net ? btn('Network play', () => go('rooms')) : '') +
    '</div></div>' +
    btn(
      'LV ' +
        level(profile.total.xp) +
        ' &nbsp; / &nbsp; ' +
        esc(user || ['Rookie', 'Contender', 'Headliner'][profile.title]),
      () => go('profile'),
      'account',
    ) +
    btn('⛶ &nbsp; Fullscreen', full, 'corner') +
    '<div class="prompt">' +
    hint(activePad ? 'A' : 'Enter', 'Select') +
    ' &nbsp; ' +
    hint(activePad ? 'D-pad' : '↑ ↓', 'Navigate') +
    '</div>',
  mode: () =>
    heading('Game mode') +
    '<div class="modes">' +
    ['1v1', 'Free for all', '2v2', 'Training']
      .map((m, i) =>
        btn(
          '<b>' +
            m +
            '</b><small>' +
            ['Two fighters', '3 or 4 fighters', 'Team battle', 'Practice moves'][i] +
            '</small>',
          () => setup(m),
          i === 0 ? 'default' : '',
          'style="--bg:url(art/stage' + i + '.webp)"',
        ),
      )
      .join('') +
    '</div>' +
    back(),
  select: playerSelect,
  arena: arenaPage,
  rules: rulePage,
  results: result,
  profile: profilePage,
  settings: () =>
    heading('Settings') +
    '<div class="columns"><div><h2>Audio & display</h2>' +
    field('Music', settings.music + '%', (d) => {
      settings.music = wrap(settings.music + 10 * d, 110)
      refresh()
    }) +
    field('Effects', settings.sfx + '%', (d) => {
      settings.sfx = wrap(settings.sfx + 10 * d, 110)
      refresh()
    }) +
    field('Graphics', ['Low', 'Balanced', 'High'][settings.quality], (d) => {
      settings.quality = wrap(settings.quality + d, 3)
      resize()
      refresh()
    }) +
    field('Screen shake', settings.shake ? 'On' : 'Off', () => {
      settings.shake = !settings.shake
      refresh()
    }) +
    btn('Fullscreen', full, 'field') +
    '</div><div><h2>Combat & input</h2>' +
    field('Hit effects', ['Minimal', 'Reduced', 'Full'][settings.effects], (d) => {
      settings.effects = wrap(settings.effects + d, 3)
      refresh()
    }) +
    field('Hit flashes', settings.flashes ? 'On' : 'Off', () => {
      settings.flashes = !settings.flashes
      refresh()
    }) +
    btn('Controls & remapping ›', () => go('controls'), 'field') +
    '<p>Tap light three times to chain hits. Release movement to use the combo. Use jump + special to recover.</p></div></div>' +
    primary('Done', goBack, 'ready') +
    back(),
  controls: controlPage,
  play: () => btn('Ⅱ', goBack, 'pauseBtn', 'aria-label="Pause"') + (g.training ? trainingBar() : ''),
  pause: pausePage,
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  unlock()
  sound('select')
  buttons.get(+b.dataset.id)?.(
    e.clientX &&
      e.clientX <
        b.getBoundingClientRect().left + (b.offsetWidth * stage.getBoundingClientRect().width) / 3200
      ? -1
      : 1,
  )
})
function input(code, pad) {
  unlock()
  if (bind) {
    if (pad >= 0 !== editPad) {
      if (code === 'Escape') goBack()
      return
    }
    const { layout, j } = bind,
      i = layout.indexOf(code)
    if (i >= 0) layout[i] = layout[j]
    layout[j] = code
    bind = null
    refresh()
    return
  }
  const controller = pad >= 0
  if (page === 'netPlay') {
    if (code === 'Escape') goBack()
    return
  }
  if (page === 'play') {
    if (
      code === 'Escape' ||
      list().some(
        (p, i) =>
          !p.cpu &&
          (controller ? p.pad === pad && settings.pads[i][9] === code : settings.keys[i][9] === code),
      )
    )
      goBack()
    return
  }
  if (page === 'loading') return
  if (page === 'select') {
    const ready = list().findIndex(
      (p, i) =>
        !p.cpu &&
        (controller ? p.pad === pad && code === settings.pads[i][4] : code === settings.keys[i][4]),
    )
    if (ready >= 0) {
      if (locked.has(ready)) locked.delete(ready)
      else locked.add(ready)
      active = ready
      sound('select')
      go(list().every((p, i) => p.cpu || locked.has(i)) ? 'arena' : 'select')
      return
    }
    const i = list().findIndex(
      (p, i) => !p.cpu && (controller ? p.pad === pad : settings.keys[i].slice(0, 2).includes(code)),
    )
    if (i >= 0 && !locked.has(i) && ((controller && [14, 15].includes(code)) || !controller)) {
      choose(i, wrap(slots[i].char + (code === 14 || code === settings.keys[i][0] ? -1 : 1), 4))
      sound('select')
      return
    }
  }
  if (controller)
    code = {
      0: 'Enter',
      1: 'Escape',
      9: 'Enter',
      12: 'ArrowUp',
      13: 'ArrowDown',
      14: 'ArrowLeft',
      15: 'ArrowRight',
    }[code]
  if (code === 'Escape') {
    goBack()
    return
  }
  if (['Enter', 'Space'].includes(code)) {
    document.activeElement?.click()
    return
  }
  const els = [...ui.querySelectorAll('button')]
  const i = els.indexOf(document.activeElement)
  if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(code)) {
    const d = ['ArrowRight', 'ArrowDown', 'KeyS'].includes(code) ? 1 : -1
    if (els[i]?.classList.contains('field') && ['ArrowRight', 'ArrowLeft'].includes(code)) {
      buttons.get(+els[i].dataset.id)(d)
    } else els[wrap(i + d, els.length)]?.focus()
    sound('select')
  }
}
const poll = listen(input)
addEventListener('blur', () => {
  if (page === 'play' && !finish) goBack()
})
function sim() {
  if (count) {
    count--
    if ([112, 71, 30].includes(count)) sound(count === 30 ? 'go' : 'tick')
    return
  }
  if (finish) {
    view.outro(g, finish)
    if (!--finish) {
      xp = record(g)
      tracking.end()
      sound('end')
      go('results')
    }
    return
  }
  g.infinite = !!dev?.infinite
  if (dev?.full) for (const p of g.players) p.meter = 100
  tick(g, read(g.players))
  view.update(g)
  for (const e of g.events) sound(e, g.players[e.id].char)
  if (g.training) {
    const p = g.players[1]
    document.querySelector('#combo').textContent =
      (g.t - p.hitAt < 60 ? p.combo : 0) + ' hits  /  ' + g.players[0].dealt + '% dealt'
  }
  if (g.over) {
    finish = 65
    music(g)
  }
}
function loop(t) {
  const elapsed = Math.min(100, t - last)
  last = t
  fps = 0.94 * fps + (0.06 * 1000) / Math.max(1, elapsed)
  const prev = activePad
  poll()
  if (prev !== activePad && ['home', 'pause'].includes(page)) refresh()
  if (page === 'netPlay') net.draw(elapsed)
  else if (page === 'play') {
    if (!dev?.frozen || finish) acc += elapsed * 0.06 * (dev?.slow ? 0.35 : 1)
    while (acc >= 1 && page === 'play') {
      acc--
      sim()
    }
    if (page === 'play') {
      view.draw(g, count, dev, fps)
      if (!count && !finish) music(g)
    }
  } else if (page === 'pause') view.draw(g, count, dev, fps)
  else if (page === 'results' || page === 'netResults') {
    const win = document.querySelector('#win')
    if (win) {
      const w = g.players[g.order[0]]
      if (winnerFrame(win, Math.floor((t - victoryStart) * 0.06), w.char, w.palette)) {
        win.hidden = false
        win.nextElementSibling.hidden = true
      }
    }
  }
  requestAnimationFrame(loop)
}
resize()
await Promise.all([loadArt('menu'), connect(), document.fonts.load('64px ImpactDisplay')])
if (document.querySelector('meta[name="impact-network"]')) {
  const { network } = await import('./online.js')
  net = network({
    view,
    show: go,
    page: () => page,
    results: (state) => {
      g = state
      xp = 0
      go('netResults')
    },
  })
  stage.classList.add('network')
}
if (developer?.enabled) {
  const { install } = await import('./developer.js')
  dev = await install({ get: () => g, sim, begin, view, rules, slots, developer })
}
go('home')
requestAnimationFrame(loop)
