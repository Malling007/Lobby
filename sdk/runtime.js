function arcade({ title, tone, hint, init, step, draw, press, unit = '' }) {
  const $ = (s) => document.querySelector(s),
    canvas = $('canvas'),
    c = canvas.getContext('2d'),
    go = $('#go'),
    pause = $('#pause'),
    sound = $('#sound')
  let mode = 'menu',
    score = 0,
    best = 0,
    muted = false,
    audio,
    last = 0,
    held = 0,
    touch = 0,
    stick = 0,
    padAction = false
  const sdk = window.Lobby
  function resize() {
    const k = Math.min(devicePixelRatio, 2)
    canvas.width = innerWidth * k
    canvas.height = innerHeight * k
    c.setTransform(canvas.width / 960, 0, 0, canvas.height / 540, 0, 0)
  }
  resize()
  addEventListener('resize', resize)
  document.title = $('h1').textContent = title
  $('p').textContent = hint
  document.body.style.setProperty('--tone', tone)
  const key = title + '-best'
  if (!sdk)
    try {
      best = Number(localStorage.getItem(key)) || 0
    } catch {}
  sdk?.init()
  sdk?.loadProgress().then((x) => {
    best = Math.max(best, Number(x?.best) || 0)
  })
  function beep(freq = 450, time = 0.1, type = 'sine') {
    if (!audio || muted) return
    const o = audio.createOscillator(),
      gain = audio.createGain()
    o.type = type
    o.frequency.value = freq
    gain.gain.setValueAtTime(0.085, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + time)
    o.connect(gain)
    gain.connect(audio.destination)
    o.start()
    o.stop(audio.currentTime + time)
  }
  function end() {
    if (mode !== 'play') return
    $('b').textContent = score.toLocaleString() + unit
    mode = 'over'
    beep(105, 0.45, 'triangle')
    const record = score > best
    best = Math.max(score, best)
    if (!sdk)
      try {
        localStorage.setItem(key, best)
      } catch {}
    sdk?.submitScore(score)
    sdk?.saveProgress({ best })
    sdk?.endGame()
    $('h1').textContent = record ? 'New best!' : 'Run over'
    $('p').textContent = score + unit + '   ·   Best ' + best + unit
    go.textContent = 'Play again'
    $('main').hidden = false
    pause.hidden = true
  }
  const game = {
    c,
    beep,
    end,
    set score(n) {
      score = Math.floor(n)
    },
    get score() {
      return score
    },
    get steer() {
      return held || touch || stick
    },
  }
  function start() {
    if (mode === 'play') return
    try {
      audio ??= new AudioContext()
      audio.resume()
    } catch {}
    if (mode !== 'paused') {
      score = 0
      init(game)
      sdk?.startGame()
    } else sdk?.setPlayingState(true)
    mode = 'play'
    last = performance.now()
    held = touch = 0
    beep(620)
    $('main').hidden = true
    pause.hidden = false
    go.blur()
  }
  function stop() {
    if (mode !== 'play') return
    mode = 'paused'
    sdk?.setPlayingState(false)
    $('main').hidden = false
    pause.hidden = true
    $('h1').textContent = 'Paused'
    $('p').textContent = hint
    go.textContent = 'Resume'
  }
  go.onclick = start
  pause.onclick = stop
  sound.onclick = () => {
    muted = !muted
    sound.textContent = muted ? 'Sound off' : 'Sound on'
    sound.blur()
    beep()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  addEventListener('blur', stop)
  const dir = (k) =>
    ['ArrowLeft', 'KeyA'].includes(k) ? -1 : ['ArrowRight', 'KeyD'].includes(k) ? 1 : 0
  addEventListener('keydown', (e) => {
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      mode === 'paused' ? start() : stop()
      return
    }
    if (e.code === 'Space' || e.code === 'Enter' || dir(e.code)) {
      e.preventDefault()
      if (mode !== 'play') {
        start()
        return
      }
      held = dir(e.code)
      press?.(held, game)
    }
  })
  addEventListener('keyup', (e) => {
    if (dir(e.code) === held) held = 0
  })
  canvas.onpointerdown = (e) => {
    if (mode === 'play') {
      touch = e.clientX < innerWidth / 2 ? -1 : 1
      press?.(touch, game)
    }
  }
  addEventListener('pointerup', () => (touch = 0))
  addEventListener('pointercancel', () => (touch = 0))
  function frame(now) {
    const pad = navigator.getGamepads?.()[0]
    if (pad) {
      const x = pad.axes[0],
        d = pad.buttons[14]?.pressed || x < -0.45 ? -1 : pad.buttons[15]?.pressed || x > 0.45 ? 1 : 0
      const a = pad.buttons[0]?.pressed
      if (a && !padAction && mode !== 'play') start()
      else if (mode === 'play' && ((d && d !== stick) || (a && !padAction))) press?.(d, game)
      stick = d
      padAction = a
    }
    if (mode === 'play') {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      step(dt, game)
      c.save()
      draw(c, game)
      c.restore()
      $('b').textContent = score.toLocaleString() + unit
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
