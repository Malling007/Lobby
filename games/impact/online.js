import { decode, encode, predict } from './protocol.js'
import { loadArt } from './render.js'
import { tick } from './engine.js'
import { read, activePad, pads, clear } from './input.js'
import { sound, music } from './sound.js'

export function network({ view, show, page, results }) {
  let ws,
    token,
    base,
    seq = 0,
    pending = [],
    lastInputs = [],
    count = 0,
    stopped = true,
    waiting = false,
    finish = 0,
    delay = 0,
    disconnectAt
  let pad = -1
  const net = { id: 0, room: '', status: '', votes: 0, send, connect, leave, draw }
  function send(message) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(message))
  }
  function leave() {
    if (base) send({ leave: true })
    stopped = true
    ws?.close()
    token = null
    finish = 0
    base = null
    clear()
    net.status = ''
    net.room = ''
  }
  function connect(options) {
    if (!options.resume) {
      leave()
      net.status = 'Connecting'
      stopped = false
      show('waiting')
      pad = activePad ? pads().findIndex(Boolean) : -1
    }
    const socket = (ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/rooms',
    ))
    socket.onopen = () => send(options)
    socket.onclose = () => {
      if (stopped || socket !== ws) return
      if (token && base && !base.over && (!disconnectAt || performance.now() - disconnectAt < 14000)) {
        disconnectAt ??= performance.now()
        net.status = 'Reconnecting'
        show('waiting')
        setTimeout(() => {
          if (socket === ws && !stopped) connect({ room: net.room, resume: token })
        }, 750)
      } else {
        leave()
        net.status = 'Connection closed'
        show('rooms')
      }
    }
    socket.onmessage = (event) => {
      if (socket !== ws || stopped) return
      const m = JSON.parse(event.data)
      if (m.error) {
        leave()
        net.status = m.error
        show('rooms')
        return
      }
      if (m.token) {
        token = m.token
        disconnectAt = 0
      }
      if (m.id !== undefined) net.id = m.id
      if (m.room) net.room = m.room
      if (m.players) {
        net.status =
          (m.public ? 'Finding opponents' : 'Room ' + m.room) + ' • ' + m.players.length + ' / ' + m.size
        show('waiting')
      }
      if (m.votes) {
        net.votes = m.votes
        if (!finish) show('netResults')
      }
      if (m.waiting) {
        waiting = true
        net.status = 'Waiting for reconnect'
        show('waiting')
        return
      }
      if (m.count !== undefined) {
        count = m.count
        if ([111, 72, 30].includes(count)) sound(count === 30 ? 'go' : 'tick')
      }
      if (m.ack) pending = pending.filter(([i]) => i > m.ack[net.id])
      if (m.state) {
        const start = !base || base.over || waiting || page() === 'waiting'
        const duplicate = base && m.state.t === base.t && !base.over
        base = m.state
        if (base.over) {
          if (finish || page() === 'netResults') return
          finish = 65
          delay = 0
          music(base)
        }
        if (start) {
          loadArt(base)
          view.reset()
          waiting = false
          delay = 0
          net.votes = 0
          pending = []
          lastInputs = base.players.map(() => 0)
          clear()
          show('netPlay')
        }
        if (duplicate) return
      } else if (m.inputs && base && m.t === base.t + 1) {
        lastInputs = m.inputs
        tick(base, m.inputs.map(decode))
      } else return
      view.update(base)
      for (const e of base.events) sound(e, base.players[e.id].char)
    }
  }
  function draw(elapsed) {
    if (!base || waiting) return
    delay += elapsed * 0.06
    if (finish) {
      while (delay >= 1 && finish) {
        delay--
        view.outro(base, finish--)
      }
      view.draw(base, 0)
      if (!finish) {
        sound('end')
        results(base)
      }
      return
    }
    while (delay >= 1) {
      delay--
      if (count) continue
      const mask = encode(read([{ pad }])[0])
      pending.push([++seq, mask])
      if (pending.length > 24) pending.shift()
      send({ input: mask, seq })
    }
    view.draw(predict(base, net.id, pending, lastInputs), count)
    if (!count) music(base)
  }
  return net
}
