// Keep standalone saves local. Embedded games use the host save for the current player.
const SkatePlatform = (() => {
  const sdk = window.Lobby
  let developer = null,
    values = {},
    remote = false,
    dirty = false,
    timer,
    running = false,
    paused = false
  function flush() {
    clearTimeout(timer)
    if (!dirty) return
    dirty = false
    const payload = { version: 1, values: { ...values } }
    return developer ? sdk.saveDeveloperProgress(payload) : sdk?.saveProgress(payload)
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
      if (!developer && state === 'over' && game.finished && game.mode === 'endless' && !game.practice)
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
        remote = true
        if (mode === 'lobby') developer = await sdk.getDeveloperSettings?.()
        const save = developer ? await sdk.loadDeveloperProgress() : await sdk.loadProgress()
        if (save?.version === 1 && save.values && typeof save.values === 'object') values = save.values
      }
    } catch {
      /* The original game also works offline. */
    }
    if (developer) {
      const tools = document.createElement('script')
      tools.async = false
      tools.src = 'developer.js'
      document.body.appendChild(tools)
    }
    for (const script of document.querySelector('#gameScripts').content.querySelectorAll('script')) {
      const element = document.createElement('script')
      element.async = false
      element.src = script.src
      document.body.appendChild(element)
    }
    window.addEventListener('pagehide', flush)
  }
  return {
    storage,
    change,
    boot,
    flush,
    get developer() {
      return developer
    },
  }
})()
SkatePlatform.boot()
