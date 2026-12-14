// The bridge never requires a parent, account or network.
;(function () {
  const config = new URLSearchParams(location.hash.slice(1)),
    host = config.get('host'),
    token = config.get('token')
  const embedded =
    window.parent !== window &&
    host &&
    token &&
    document.referrer &&
    new URL(document.referrer).origin === host
  const storage = 'lobby:' + location.pathname
  const pending = new Map()
  let ready = false,
    initPromise,
    serial = 0
  addEventListener('message', (e) => {
    const m = e.data
    if (e.source !== parent || e.origin !== host || !m || m.token !== token || m.v !== 1) return
    const cb = pending.get(m.id)
    if (cb) {
      pending.delete(m.id)
      cb(m.value)
    }
  })
  function send(method, data) {
    if (!embedded) return Promise.resolve(null)
    const id = ++serial
    return new Promise((resolve) => {
      pending.set(id, resolve)
      parent.postMessage({ v: 1, method, data, id, token }, host)
      setTimeout(
        () => {
          if (pending.delete(id)) resolve(null)
        },
        method === 'init' ? 1200 : 8000,
      )
    })
  }
  function local(method, data) {
    try {
      if (method === 'saveProgress') {
        localStorage.setItem(storage, JSON.stringify(data))
        return true
      }
      if (method === 'loadProgress') return JSON.parse(localStorage.getItem(storage))
    } catch {}
    return null
  }
  const crazy = () => window.CrazyGames?.SDK
  const init = () =>
    (initPromise ??= (async () => {
      if (embedded) {
        ready = !!(await send('init'))
        if (ready) return 'lobby'
      }
      if (crazy()) {
        try {
          await crazy().init()
          return 'crazygames'
        } catch {}
      }
      return 'standalone'
    })())
  async function call(method, data) {
    const mode = await init()
    if (ready) return send(method, data)
    if (mode === 'crazygames') {
      try {
        const sdk = crazy()
        if (method === 'startGame' || (method === 'setPlayingState' && data === true))
          return sdk.game.gameplayStart()
        if (method === 'endGame' || (method === 'setPlayingState' && data === false))
          return sdk.game.gameplayStop()
        if (method === 'saveProgress') return sdk.data.setItem(storage, JSON.stringify(data))
        if (method === 'loadProgress') return JSON.parse(await sdk.data.getItem(storage))
        if (method === 'getUser') return await sdk.user.getUser()
      } catch {}
    }
    return local(method, data)
  }
  window.Lobby = { init }
  for (const method of [
    'startGame',
    'endGame',
    'submitScore',
    'saveProgress',
    'loadProgress',
    'getUser',
    'setPlayingState',
  ])
    window.Lobby[method] = (data) => call(method, data)
})()
