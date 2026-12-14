'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api, auth, message } from '../lib/client'
import { avatars, cloud, recent, elapsed, total, date, type Profile, type Library } from '../lib/model'
import { Row, useLobby } from './Shell'
function Edit({ done }: { done: () => void }) {
  const { user, reload, toast } = useLobby(),
    [avatar, select] = useState(user?.avatar || avatars[0]),
    [busy, set] = useState(false)
  const router = useRouter()
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        set(true)
        try {
          const fields = new FormData(e.currentTarget)
          const profile = await api('profile', {
            username: fields.get('username'),
            avatar,
            bio: fields.get('bio'),
            visible: fields.has('visible'),
          })
          await reload()
          done()
          router.push('/profile/' + profile.username)
        } catch (err) {
          toast(message(err))
        } finally {
          set(false)
        }
      }}
    >
      <label>
        Username
        <input
          name="username"
          required
          pattern="[a-zA-Z0-9_]{3,20}"
          title="3 to 20 letters, numbers or underscores"
          defaultValue={user?.username}
        />
      </label>
      <div className="avatars">
        {Array.from(new Set([...avatars, avatar])).map((a) => (
          <button type="button" key={a} aria-pressed={avatar === a} onClick={() => select(a)}>
            <img alt={'Avatar ' + (avatars.indexOf(a) + 1)} src={a} />
          </button>
        ))}
      </div>
      <label>
        Upload avatar
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            set(true)
            try {
              if (file.size > 3000000) throw Error('Choose an image under 3 MB.')
              const res = await fetch('/api/avatar', {
                method: 'POST',
                body: file,
                headers: { 'X-Lobby': 'avatar' },
              })
              const data = await res.json()
              if (!res.ok) throw Error(data.error)
              select(data.url)
            } catch (err) {
              toast(message(err))
            } finally {
              set(false)
            }
          }}
        />
      </label>
      <label>
        Bio
        <textarea name="bio" maxLength={180} defaultValue={user?.bio} />
      </label>
      <label>
        <input type="checkbox" name="visible" defaultChecked={user?.visible} /> Public profile
      </label>
      <p>Ranked scores show your username and avatar.</p>
      <button disabled={busy} className="primary">
        Save profile
      </button>
    </form>
  )
}
export function Account({
  close,
  initialSignup = false,
}: {
  close: () => void
  initialSignup?: boolean
}) {
  const { logged, user, reload, logout } = useLobby()
  const [signup, toggle] = useState(initialSignup),
    [avatar, select] = useState(avatars[0]),
    [useEmail, switchEmail] = useState(false),
    [feedback, report] = useState(''),
    [busy, set] = useState(false)
  const usernameLogin = process.env.NEXT_PUBLIC_USERNAME_LOGIN === 'true'
  const email = process.env.NEXT_PUBLIC_EMAIL_LOGIN === 'true',
    google = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === 'true'
  const byName = usernameLogin && !useEmail
  if (logged && !user)
    return (
      <>
        <h2>Choose your profile</h2>
        <Edit done={close} />
        <button className="secondary" onClick={logout}>
          Sign out
        </button>
      </>
    )
  return (
    <>
      <h2>{signup ? 'Create account' : 'Sign in'}</h2>
      {signup && <p>Save your favorites and pick up where you left off on any device.</p>}
      {google && (
        <button
          className="secondary"
          onClick={async () => {
            const result = await auth()!.auth.signInWithOAuth({
              provider: 'google',
              options: { redirectTo: location.origin + '/auth/callback' },
            })
            if (result.error) report(result.error.message)
          }}
        >
          Continue with Google
        </button>
      )}
      {(email || byName) && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            set(true)
            report('')
            const fields = new FormData(e.currentTarget)
            const password = String(fields.get('password'))
            try {
              if (byName) {
                await api(signup ? 'register' : 'login', {
                  username: fields.get('username'),
                  password,
                  avatar,
                })
                location.replace(location.pathname === '/signup' ? '/' : location.pathname)
                return
              }
              const creds = { email: String(fields.get('email')), password }
              const client = auth()!.auth
              const result = signup
                ? await client.signUp({
                    ...creds,
                    options: { emailRedirectTo: location.origin + '/auth/callback' },
                  })
                : await client.signInWithPassword(creds)
              if (result.error) throw result.error
              if (!result.data.session) report('Check your email to confirm your account.')
              else {
                close()
                await reload()
              }
            } catch (err) {
              report(message(err))
            } finally {
              set(false)
            }
          }}
        >
          {byName ? (
            <label>
              Username
              <input
                name="username"
                required
                pattern="[a-zA-Z0-9_]{3,20}"
                title="3 to 20 letters, numbers or underscores"
                autoCapitalize="none"
                autoComplete="username"
                spellCheck={false}
                minLength={3}
                maxLength={20}
              />
              {signup && <small>3 to 20 letters, numbers or underscores</small>}
            </label>
          ) : (
            <label>
              Email
              <input type="email" autoComplete="email" name="email" required />
            </label>
          )}
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              minLength={8}
              maxLength={128}
            />
            {signup && (
              <small>
                At least 8 characters.
                {byName ? ' Save your password. Email recovery is unavailable.' : ''}
              </small>
            )}
          </label>
          {byName && signup && (
            <fieldset>
              <legend>Choose an avatar</legend>
              <div className="avatars">
                {avatars.map((a, i) => (
                  <button type="button" key={a} aria-pressed={a === avatar} onClick={() => select(a)}>
                    <img alt={'Avatar ' + (i + 1)} src={a} />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {feedback && <p role="alert">{feedback}</p>}
          <button className="primary" disabled={busy}>
            {signup ? 'Create account' : 'Sign in'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              toggle(!signup)
              report('')
            }}
          >
            {signup ? 'Already a member? Sign in' : 'Create account'}
          </button>
          {usernameLogin && email && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                switchEmail(!useEmail)
                report('')
              }}
            >
              Use {byName ? 'email' : 'username'} instead
            </button>
          )}
        </form>
      )}
      {!usernameLogin && !google && !email && (
        <p>Guest play is available. Account registration is closed.</p>
      )}
      {!email && !byName && <p role="status">{feedback}</p>}
      {initialSignup && (
        <Link className="guestLink" href="/">
          Continue as guest
        </Link>
      )}
    </>
  )
}
export function SettingsPage() {
  const { user, logged, account, ready, logout, invite, developer, reload, toast } = useLobby()
  const [switching, setSwitching] = useState(false)
  const [autoplay, auto] = useState(true)
  useEffect(() => auto(localStorage.getItem('autoplay') !== 'off'), [])
  return (
    <div className="narrow">
      <h1>Settings</h1>
      {ready && logged && (
        <div className="accountTools">
          <button className="secondary" onClick={invite}>
            Copy sign-up link
          </button>
          <button className="secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      )}
      {ready && cloud && !logged && (
        <Link className="primary" href="/signup">
          Create account
        </Link>
      )}
      {ready && user && developer !== undefined && (
        <label className="preference">
          <input
            type="checkbox"
            checked={developer}
            disabled={switching}
            onChange={async (event) => {
              setSwitching(true)
              try {
                await api('developerMode', { enabled: event.target.checked })
                await reload()
                if (typeof BroadcastChannel !== 'undefined') {
                  const modes = new BroadcastChannel('lobby-mode')
                  modes.postMessage('refresh')
                  modes.close()
                }
              } catch (err) {
                toast(message(err))
              } finally {
                setSwitching(false)
              }
            }}
          />{' '}
          Developer Mode
          <small className="devHint">
            Use separate test saves in all games. No rankings or play history.
          </small>
        </label>
      )}
      <label className="preference">
        <input
          type="checkbox"
          checked={autoplay}
          onChange={(e) => {
            auto(e.target.checked)
            localStorage.setItem('autoplay', e.target.checked ? 'on' : 'off')
          }}
        />{' '}
        Autoplay featured games and videos
      </label>
      {ready &&
        (user ? (
          <Edit done={() => {}} />
        ) : (
          <>
            <p>You’re playing as a guest. Your library and progress stay in this browser.</p>
            {cloud && (
              <button className="primary" onClick={account}>
                {logged ? 'Finish your profile' : 'Sign in'}
              </button>
            )}
            <Link className="secondary" href="/library">
              View library
            </Link>
          </>
        ))}
    </div>
  )
}
export function ProfilePage({ username }: { username: string }) {
  const { games, user } = useLobby(),
    [view, show] = useState<{ profile: Profile; library: Library } | null>(null),
    [error, fail] = useState('')
  useEffect(() => {
    if (cloud)
      api('view', { username })
        .then(show)
        .catch((e) => fail(message(e)))
    else fail('Profile unavailable.')
  }, [username])
  if (!view) return <p>{error || 'Loading profile…'}</p>
  const { profile: p, library: l } = view,
    played = recent(games, l)
  return (
    <>
      <div className="profile">
        <img src={p.avatar} alt="" />
        <div>
          <h1>{p.username}</h1>
          <p>Member since {date(p.created_at)}</p>
          <p>{p.bio}</p>
        </div>
        {p.id === user?.id && (
          <Link href="/settings" className="secondary">
            Edit profile
          </Link>
        )}
      </div>
      <h2>
        {played.length} games played · {elapsed(total(l))}
      </h2>
      <Row
        title="Personal bests"
        list={games.filter((g) => l[g.slug]?.best != null)}
        library={l}
        mode="best"
      />
      <Row title="Favorites" list={games.filter((g) => l[g.slug]?.favorite)} library={l} />
      <Row title="Recently played" list={played} library={l} mode="recent" />
    </>
  )
}
