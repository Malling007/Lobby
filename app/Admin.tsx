'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Upload } from 'tus-js-client'
import { api, message, auth } from '../lib/client'
import { categories, inputs, elapsed, origin, type Profile, type Rank, type Game } from '../lib/model'
import { useLobby } from './Shell'
type Overview = {
  games: Game[]
  versions: Game[]
  users: Profile[]
  scores: (Rank & { game_id: string })[]
  stats: Record<string, number>
  history: { seconds: number; plays: number; user_id: string }[]
}
const blank: Game = {
  title: '',
  slug: '',
  categories: [],
  devices: [],
  cover: '',
  thumbnail: '',
  description: '',
  ratio: 16 / 9,
  controls: '',
  release: '',
  featured: 0,
  version: '1.0.0',
  notes: '',
  status: 'draft',
  score: 'none',
  unit: ' pts',
  rate: 100,
}
async function upload(file: File, kind: string, progress: (v: string) => void) {
  if (file.size > 50000000) throw Error('Choose a file smaller than 50 MB.')
  const { path, token } = await api('ticket')
  if (file.size > 6 * 1024 * 1024) {
    await new Promise<void>((resolve, reject) => {
      const job = new Upload(file, {
        endpoint: process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1/upload/resumable',
        headers: { 'x-signature': token, apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
        uploadDataDuringCreation: true,
        metadata: {
          bucketName: 'staging',
          objectName: path,
          contentType: file.type || 'application/octet-stream',
        },
        chunkSize: 6 * 1024 * 1024,
        retryDelays: [0, 2000, 5000, 10000],
        removeFingerprintOnSuccess: true,
        onProgress: (sent, total) => progress(Math.floor((sent * 100) / total) + '% uploaded'),
        onError: reject,
        onSuccess: () => resolve(),
      })
      job.start()
    })
  } else {
    const result = await auth()!.storage.from('staging').uploadToSignedUrl(path, token, file)
    if (result.error) throw result.error
  }
  progress('Checking files…')
  return api('prepare', { path, kind })
}
export default function Admin() {
  const { toast } = useLobby(),
    router = useRouter()
  const [data, set] = useState<Overview>(),
    [game, edit] = useState<Game | null>(null),
    [busy, progress] = useState(''),
    [preview, show] = useState(''),
    [existing, lock] = useState(false)
  const refresh = useCallback(async () => {
    try {
      set(await api('admin'))
    } catch (err) {
      toast(message(err))
    }
  }, [toast])
  useEffect(() => {
    refresh()
  }, [refresh])
  async function perform(task: () => Promise<void>) {
    progress('Working…')
    try {
      await task()
    } catch (err) {
      toast(message(err))
    } finally {
      progress('')
    }
  }
  async function save(action: string, body: object) {
    await perform(async () => {
      await api(action, body)
      await refresh()
      router.refresh()
      edit(null)
      show('')
      toast('Changes saved')
    })
  }
  if (!data) return <p>Loading dashboard…</p>
  const { games, users, scores, stats, history, versions } = data
  if (!game)
    return (
      <div className="admin">
        <h1>Dashboard</h1>
        <div className="metrics">
          {Object.entries(stats).map(([k, v]) => (
            <div key={k}>
              <p>
                {k === 'active'
                  ? 'Active in 7 days'
                  : k === 'seconds'
                    ? 'Playtime'
                    : k === 'players'
                      ? 'Unique players'
                      : k.replaceAll('_', ' ')}
              </p>
              <h2>{k === 'seconds' ? elapsed(v) : v}</h2>
            </div>
          ))}
        </div>
        <p>
          Most played ·{' '}
          {[...games]
            .filter((g) => g.plays)
            .sort((a, b) => b.plays! - a.plays!)
            .slice(0, 3)
            .map((g) => g.title + ' (' + g.plays + ')')
            .join(', ') || 'No plays yet'}
        </p>
        <p>
          Recently published ·{' '}
          {[...games]
            .filter((g) => g.status === 'published')
            .sort((a, b) => b.release.localeCompare(a.release))
            .slice(0, 3)
            .map((g) => g.title)
            .join(', ') || 'None'}
        </p>
        <section>
          <div className="heading">
            <h2>Games</h2>
            <button
              className="primary"
              onClick={() => {
                lock(false)
                edit(blank)
              }}
            >
              Add game
            </button>
          </div>
          {games.map((g) => (
            <button
              key={g.slug}
              className="result"
              onClick={() => {
                lock(true)
                edit(g)
              }}
            >
              {g.thumbnail && <img src={g.thumbnail} alt="" />}
              {g.title}
              <p>
                v{g.version} · {g.status} {g.featured ? '· Featured ' + g.featured : ''}
              </p>
            </button>
          ))}
        </section>
        <section>
          <h2>Players</h2>
          {!users.length && <p>No registered players yet.</p>}
          {users.map((u) => {
            const rows = history.filter((h) => h.user_id === u.id)
            return (
              <div key={u.id} className="rank">
                <img src={u.avatar} alt="" />
                {u.username}
                <p>
                  {rows.length} games · {elapsed(rows.reduce((n, r) => n + r.seconds, 0))}
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    const name = prompt('New username', u.username)
                    if (name) save('rename', { id: u.id, username: name })
                  }}
                >
                  Rename
                </button>
              </div>
            )
          })}
        </section>
        <section>
          <h2>Scores</h2>
          {!scores.length && <p>No scores yet.</p>}
          {scores.map((s) => (
            <div key={s.game_id + s.id} className="rank">
              {s.username} · {s.game_id} · {s.score}
              <button
                className="secondary"
                onClick={() => {
                  if (confirm('Remove this score?')) save('remove', { id: s.id, slug: s.game_id })
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>
    )
  function change(p: Partial<Game>) {
    edit((current) => (current ? { ...current, ...p } : null))
  }
  function fileInput(kind: string) {
    return (
      <label key={kind}>
        {kind === 'zip' ? 'Game ZIP' : kind}
        <input
          type="file"
          accept={
            kind === 'zip'
              ? '.zip'
              : kind === 'video'
                ? 'video/mp4,video/webm'
                : 'image/jpeg,image/webp,image/png'
          }
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file || !game) return
            perform(async () => {
              const result = await upload(file, kind, progress)
              if (kind === 'zip') {
                if (existing && game.slug !== result.config.slug)
                  throw Error('This archive belongs to another game.')
                const config = existing
                  ? { version: result.config.version || game.version, notes: result.config.notes || '' }
                  : Object.fromEntries(
                      Object.entries(result.config).filter(
                        ([k, v]) =>
                          Object.hasOwn(blank, k) &&
                          typeof v === typeof blank[k as keyof Game] &&
                          (!Array.isArray(v) || v.every((x) => typeof x === 'string')),
                      ),
                    )
                change({ ...config, status: existing ? game.status : 'draft', bundle: result.bundle })
                show(origin + result.path)
              } else change({ [kind]: result.url })
              toast('Upload complete')
            })
          }}
        />
      </label>
    )
  }
  return (
    <div className="admin">
      <div className="heading">
        <h1>{existing ? 'Edit game' : 'Add game'}</h1>
        <button
          className="secondary"
          onClick={() => {
            edit(null)
            show('')
          }}
        >
          Cancel
        </button>
      </div>
      {existing && (
        <label>
          Load version
          <select
            value={game.version}
            onChange={(e) => {
              const v = versions.find((v) => v.slug === game.slug && v.version === e.target.value)
              if (v) {
                edit(v)
                show('')
              }
            }}
          >
            {versions
              .filter((v) => v.slug === game.slug)
              .map((v) => (
                <option key={v.version}>{v.version}</option>
              ))}
          </select>
        </label>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!existing && games.some((g) => g.slug === game.slug))
            return toast('This slug is already in use.')
          save('publish', { game })
        }}
      >
        <fieldset disabled={!!busy}>
          {fileInput('zip')}
          {(['title', 'slug', 'version', 'release', 'featured', 'ratio'] as const).map((k) => (
            <label key={k}>
              {k === 'featured' ? 'Featured order, 0 to hide' : k}
              <input
                disabled={existing && k === 'slug'}
                type={k === 'release' ? 'date' : typeof game[k] === 'number' ? 'number' : 'text'}
                step="any"
                value={game[k]}
                onChange={(e) =>
                  change({ [k]: typeof game[k] === 'number' ? Number(e.target.value) : e.target.value })
                }
              />
            </label>
          ))}
          <label>
            Visibility
            <select value={game.status} onChange={(e) => change({ status: e.target.value })}>
              <option value="draft">Unpublished</option>
              <option value="soon">Coming soon</option>
              <option value="published">Published</option>
            </select>
          </label>
          {(['description', 'controls', 'notes'] as const).map((k) => (
            <label key={k}>
              {k === 'notes' ? 'Patch notes' : k}
              <textarea value={game[k]} onChange={(e) => change({ [k]: e.target.value })} />
            </label>
          ))}
          {(['categories', 'devices'] as const).map((k) => (
            <div key={k}>
              <h3>{k}</h3>
              <div className="checks">
                {(k === 'categories' ? categories : inputs).map((v) => (
                  <label key={v}>
                    <input
                      type="checkbox"
                      checked={game[k].includes(v)}
                      onChange={(e) =>
                        change({
                          [k]: e.target.checked ? [...game[k], v] : game[k].filter((x) => x !== v),
                        })
                      }
                    />{' '}
                    {v}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <label>
            Leaderboard
            <select
              value={game.score}
              onChange={(e) =>
                change({ score: e.target.value, unit: e.target.value === 'low' ? ' ms' : ' pts' })
              }
            >
              <option value="none">Disabled</option>
              <option value="high">Highest score</option>
              <option value="low">Fastest time in ms</option>
            </select>
          </label>
          {game.score === 'high' && (
            <>
              <label>
                Maximum points per second
                <input
                  type="number"
                  value={game.rate}
                  onChange={(e) => change({ rate: Number(e.target.value) })}
                />
              </label>
              <label>
                Score suffix
                <input value={game.unit} onChange={(e) => change({ unit: e.target.value })} />
              </label>
            </>
          )}
          {(['thumbnail', 'cover', 'portrait', 'video'] as const).map((k) => (
            <div key={k}>
              {fileInput(k)}
              {game[k] && (
                <button type="button" onClick={() => change({ [k]: '' })}>
                  Clear {k}
                </button>
              )}
            </div>
          ))}
        </fieldset>
        {game.cover && <img src={game.cover} alt="Cover preview" className="rounded-2xl" />}
        <div className="checks">
          <button disabled={!!busy} className="primary">
            {busy || 'Save changes'}
          </button>
          {(game.bundle || existing) && (
            <button
              disabled={!!busy}
              className="secondary"
              type="button"
              onClick={() =>
                perform(async () =>
                  show(
                    origin +
                      (game.bundle
                        ? (await api('preview', { bundle: game.bundle })).path
                        : '/' + game.slug + '/index.html'),
                  ),
                )
              }
            >
              Preview game
            </button>
          )}
          {existing && (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                if (
                  prompt(
                    'Delete game, scores, favorites and saves. Type ' + game.slug + ' to confirm.',
                  ) === game.slug
                )
                  save('delete', { slug: game.slug })
              }}
            >
              Delete game
            </button>
          )}
        </div>
      </form>
      {preview && (
        <iframe
          style={{ width: '100%', aspectRatio: game.ratio }}
          src={preview}
          title="Game preview"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock"
        />
      )}
    </div>
  )
}
