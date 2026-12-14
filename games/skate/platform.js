// Keep standalone saves local. Embedded games use the host save for the current player.
const SkatePlatform = (() => {
  const sdk = window.Lobby
  let values = {},
    remote = false,
    dirty = false,
    timer,
    running = false,
    paused = false
  function flush() {
    clearTimeout(timer)
    if (!dirty) return
    dirty = false
    sdk?.saveProgress({ version: 1, values: { ...values } })
  }
  const storage = {
    getItem(key) {
      if (!remote)
        try {
          return localStorage.getItem(key)
        } catch {}
      return values[key] ?? null
    },
    setItem(key, value) {
      const text = String(value)
      if (!remote)
        try {
          localStorage.setItem(key, text)
          return
        } catch {}
      if (values[key] === text) return
      values[key] = text
      if (remote) {
        if (!dirty) timer = setTimeout(flush, 250)
        dirty = true
      }
    },
  }
  function change(state, game) {
    if (state === 'run') {
      if (!running) sdk?.startGame()
      else if (paused) sdk?.setPlayingState(true)
      running = true
      paused = false
    } else if (running && (state === 'over' || state === 'start')) {
      if (state === 'over' && game.finished && game.mode === 'endless' && !game.practice)
        sdk?.submitScore(game.score)
      sdk?.endGame()
      running = paused = false
      flush()
    } else if (running && !paused) {
      paused = true
      sdk?.setPlayingState(false)
      flush()
    }
  }
  async function boot() {
    try {
      const mode = await sdk?.init()
      if (mode === 'lobby' || mode === 'crazygames') {
        const save = await sdk.loadProgress()
        if (save?.version === 1 && save.values && typeof save.values === 'object') values = save.values
        remote = true
      }
    } catch {
      /* The original game also works offline. */
    }
    for (const script of document.querySelector('#gameScripts').content.querySelectorAll('script')) {
      const element = document.createElement('script')
      element.async = false
      element.src = script.src
      document.body.appendChild(element)
    }
    window.addEventListener('pagehide', flush)
  }
  return { storage, change, boot }
})()
SkatePlatform.boot()
