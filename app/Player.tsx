'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Play,
  RotateCcw,
  Maximize,
  Minimize,
  Share2,
  RectangleHorizontal,
  Trophy,
  LoaderCircle,
  Monitor,
} from 'lucide-react'
import { cloud, type Game, type Rank, type RecordData, origin, points, date, better } from '../lib/model'
import { api, message } from '../lib/client'
import DeveloperPanel from './DeveloperPanel'
import { openTestSave } from '../lib/test-save'
import { Favorite, Row, useLobby } from './Shell'
export default function Player({ game: g }: { game: Game }) {
  const { lib, user, patch, toast, games, ready, developer } = useLobby()
  const test = useRef<Awaited<ReturnType<typeof openTestSave>> | null>(null)
  const [src, load] = useState(''),
    [status, statusSet] = useState('idle'),
    [theater, wide] = useState(false),
    [full, fullscreen] = useState(false),
    [ranks, rank] = useState<Rank[]>([])
  const frame = useRef<HTMLIFrameElement>(null),
    stage = useRef<HTMLDivElement>(null)
  const current = useRef({ record: lib[g.slug] || ({} as RecordData), user, patch })
  useEffect(() => {
    current.current = { record: lib[g.slug] || {}, user, patch }
  }, [lib, g.slug, user, patch])
  const leaderboard = useCallback(() => {
    if (cloud && g.score !== 'none')
      api('ranks', { slug: g.slug })
        .then(rank)
        .catch((err) => toast(message(err)))
  }, [g, toast])
  const launch = useCallback(async () => {
    if (!ready) return
    statusSet('loading')
    load('')
    try {
      if (developer) {
        await test.current?.settle()
        test.current = await openTestSave(g.slug)
      }
      const path = g.bundle ? (await api('launch', { slug: g.slug })).path : '/' + g.slug + '/index.html'
      if (new URL(origin).origin === location.origin) throw Error('Use a separate game origin.')
      load(
        origin + path + '#' + new URLSearchParams({ host: location.origin, token: crypto.randomUUID() }),
      )
    } catch (err) {
      statusSet('error')
      toast(message(err))
    }
  }, [ready, g, toast, developer])
  useEffect(() => {
    leaderboard()
    if (new URLSearchParams(location.search).has('start')) launch()
  }, [leaderboard, launch])
  useEffect(() => {
    function sync() {
      fullscreen(!!document.fullscreenElement)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        fullscreen(false)
        wide(false)
      }
    }
    document.addEventListener('fullscreenchange', sync)
    window.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    if (!src) return
    const sandbox = test.current
    if (developer && !sandbox) return
    const token = new URLSearchParams(src.split('#')[1]).get('token')
    let playing = false,
      active = false,
      last = 0,
      managed = false,
      loaded = false,
      closed = false,
      session: Promise<string | null> = Promise.resolve(null),
      lastBeat = 0
    const timeout = setTimeout(() => {
      if (!loaded) statusSet('error')
    }, 16000)
    function change(p: RecordData) {
      const state = current.current
      state.record = { ...state.record, ...p }
      state.patch(g, p)
    }
    function beat(end = false) {
      if (!playing) return
      const now = Date.now(),
        delta = active && !document.hidden ? Math.min(16, (now - last) / 1000) : 0
      last = now
      if (delta > 0) change({ seconds: (current.current.record.seconds || 0) + delta })
      if (cloud && (end || now - lastBeat > 12000)) {
        lastBeat = now
        session
          .then((id) => id && api('heartbeat', { id, end, active: active && !document.hidden }))
          .catch(() => {})
      }
      if (end) playing = active = false
    }
    function start() {
      if (sandbox || playing) return
      last = lastBeat = Date.now()
      playing = active = true
      change({ plays: (current.current.record.plays || 0) + 1, last })
      if (cloud) {
        let visitor = localStorage.getItem('visitor')
        if (!visitor) {
          visitor = crypto.randomUUID()
          localStorage.setItem('visitor', visitor)
        }
        session = api('start', {
          slug: g.slug,
          visitor,
          device: matchMedia('(pointer:coarse)').matches ? 'touch' : 'desktop',
        })
          .then((d) => d.id)
          .catch(() => null)
      }
    }
    const fallback = () => {
      if (!managed && loaded) {
        active = !document.hidden && document.activeElement === frame.current
        if (active) start()
      }
    }
    const interval = setInterval(() => {
      fallback()
      beat()
    }, 3000)
    const visibility = () => {
      beat()
      if (document.hidden) {
        active = false
        lastBeat = 0
        beat()
      } else if (!managed) active = playing
    }
    document.addEventListener('visibilitychange', visibility)
    const end = () => beat(true)
    window.addEventListener('pagehide', end)
    const onLoad = () => {
      if (closed) return
      loaded = true
      clearTimeout(timeout)
      statusSet('ready')
      if (managed) frame.current?.focus()
    }
    const el = frame.current
    el?.addEventListener('load', onLoad)
    async function receive(event: MessageEvent) {
      const m = event.data
      if (
        event.source !== el?.contentWindow ||
        event.origin !== origin ||
        !m ||
        m.v !== 1 ||
        m.token !== token ||
        !Number.isSafeInteger(m.id)
      )
        return
      const reply = (value: unknown) => {
        if (!closed) el?.contentWindow?.postMessage({ v: 1, id: m.id, token, value }, origin)
      }
      if (m.method === 'init') {
        managed = true
        onLoad()
        reply(sandbox ? { developer: true, fresh: sandbox.snapshot.fresh } : true)
        return
      }
      if (!managed) return
      const { record, user } = current.current
      switch (m.method) {
        case 'getUser':
          return reply(user ? { username: user.username, avatar: user.avatar } : null)
        case 'loadProgress':
          return reply(sandbox ? sandbox.snapshot.save : (record.save ?? null))
        case 'saveProgress':
          try {
            if (JSON.stringify(m.data).length > 65536) return reply(false)
            if (sandbox) await sandbox.write(m.data)
            else change({ save: m.data })
          } catch (err) {
            if (sandbox) toast(message(err))
            return reply(false)
          }
          break
        case 'startGame':
          start()
          break
        case 'setPlayingState':
          if (typeof m.data !== 'boolean' || !playing) return reply(false)
          beat()
          active = m.data
          lastBeat = 0
          beat()
          break
        case 'endGame':
          beat(true)
          break
        case 'submitScore': {
          if (!playing || g.score === 'none' || !Number.isSafeInteger(m.data) || m.data < 0)
            return reply(false)
          const n = m.data
          if (!user) {
            if (better(g, n, record.best)) change({ best: n })
            break
          }
          try {
            const id = await session
            if (!id) return reply(false)
            const result = await api('score', { id, score: n })
            if (!closed) {
              if (better(g, result.best, current.current.record.best)) change({ best: result.best })
              leaderboard()
            }
          } catch (e) {
            toast(message(e))
            return reply(false)
          }
          break
        }
        default:
          return reply(false)
      }
      reply(true)
    }
    window.addEventListener('message', receive)
    return () => {
      closed = true
      end()
      clearInterval(interval)
      clearTimeout(timeout)
      window.removeEventListener('message', receive)
      el?.removeEventListener('load', onLoad)
      window.removeEventListener('pagehide', end)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [src, g, toast, leaderboard, developer])
  async function toggle() {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    if (full) {
      fullscreen(false)
      return
    }
    if (stage.current?.requestFullscreen)
      try {
        await stage.current.requestFullscreen()
        return
      } catch {}
    fullscreen(true)
  }
  async function share() {
    try {
      const url = location.origin + '/play/' + g.slug
      if (navigator.share) await navigator.share({ title: g.title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast('Link copied')
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError')
        window.prompt('Copy game link', location.origin + '/play/' + g.slug)
    }
  }
  return (
    <div className={'player ' + (theater ? 'cinema' : '')}>
      <div ref={stage} className={'stage ' + (full ? 'full' : '')}>
        <div
          className="screen"
          style={{
            aspectRatio: g.ratio,
            maxWidth: full
              ? 'min(100%, calc((100dvh - 76px) * ' + g.ratio + '))'
              : 'min(100%, ' + g.ratio * (theater ? 84 : 72) + 'dvh)',
          }}
        >
          {src && status !== 'error' && (
            <iframe
              key={src}
              ref={frame}
              title={g.title}
              src={src}
              sandbox="allow-scripts allow-same-origin allow-pointer-lock"
              allow="fullscreen; gamepad; autoplay"
              referrerPolicy="origin"
            />
          )}
          {status !== 'ready' && (
            <div className="splash">
              <img src={g.cover} alt="" />
              {status === 'loading' ? (
                <LoaderCircle className="animate-spin" size={40} />
              ) : (
                <button className="primary" disabled={!ready} onClick={launch}>
                  <Play size={18} fill="currentColor" />
                  {status === 'error' ? 'Retry load' : 'Play now'}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="toolbar">
          <h2>{g.title}</h2>
          {developer && src && status === 'ready' && (
            <DeveloperPanel
              key={src}
              src={src}
              frame={frame}
              reset={async (fresh) => {
                if (!test.current) throw Error('Restart this game.')
                await test.current.reset(fresh)
                await launch()
              }}
            />
          )}
          <Favorite game={g} />
          <button title="Restart" onClick={launch}>
            <RotateCcw />
          </button>
          <button title="Share" onClick={share}>
            <Share2 />
          </button>
          <button title="Theater mode" aria-pressed={theater} onClick={() => wide(!theater)}>
            <RectangleHorizontal />
          </button>
          <button title="Fullscreen" onClick={toggle}>
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className="columns">
        <div>
          <h2>About {g.title}</h2>
          <p>{g.description}</p>
          <h3>How to play</h3>
          <p>{g.controls}</p>
          <p className="meta">
            {!g.devices.includes('Touch') && (
              <>
                <Monitor size={18} />
                Desktop required ·{' '}
              </>
            )}
            {g.devices.join(' · ')}
          </p>
          <p className="meta">
            {date(g.release)} · v{g.version}
          </p>
          {g.notes && (
            <details>
              <summary>Patch notes</summary>
              {(g.patches?.length ? g.patches : [g]).map((p) => (
                <p key={p.version}>
                  v{p.version} · {p.notes}
                </p>
              ))}
            </details>
          )}
        </div>
        {g.score !== 'none' && (
          <div>
            <h2>
              <Trophy />
              Personal best
            </h2>
            <p>{points(g, lib[g.slug]?.best)}</p>
            {cloud && (
              <>
                <h3>All-time leaderboard</h3>
                {!ranks.length && <p>No scores yet.</p>}
                {ranks.map((r) => (
                  <Link className="rank" key={r.id} href={'/profile/' + r.username}>
                    {r.rank}
                    <img src={r.avatar} alt="" />
                    {r.username}
                    <strong>{points(g, r.score)}</strong>
                  </Link>
                ))}
              </>
            )}
          </div>
        )}
      </div>
      <Row
        title="More games"
        list={games
          .filter((o) => o.slug !== g.slug)
          .sort(
            (a, b) =>
              Number(b.categories.some((c) => g.categories.includes(c))) -
              Number(a.categories.some((c) => g.categories.includes(c))),
          )
          .slice(0, 6)}
      />
    </div>
  )
}
