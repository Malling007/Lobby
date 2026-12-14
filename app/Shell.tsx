'use client'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { get, set, update } from 'idb-keyval'
import {
  Home,
  Compass,
  LibraryBig,
  Search,
  UserRound,
  X,
  LogOut,
  Link2,
  Settings,
  Shield,
  ChevronRight,
  Heart,
  Play,
  ChevronLeft,
  Clock3,
  Flame,
  LayoutGrid,
  CalendarDays,
  ArrowRight,
  Monitor,
  Star,
  Zap,
} from 'lucide-react'
import { motion, useReducedMotion, MotionConfig } from 'motion/react'
import {
  type Game,
  type Library,
  type RecordData,
  type Profile,
  cloud,
  recent,
  categories,
  points,
  elapsed,
  date,
} from '../lib/model'
import { auth, api, message } from '../lib/client'
import Player from './Player'
import { Account, ProfilePage, SettingsPage } from './Account'
const Admin = dynamic(() => import('./Admin'))
type Context = {
  games: Game[]
  upcoming: Game[]
  lib: Library
  user: Profile | null
  logged: boolean
  admin: boolean
  developer: boolean | undefined
  ready: boolean
  patch: (g: Game, p: RecordData) => void
  toast: (v: string) => void
  reload: () => Promise<void>
  account: () => void
  logout: () => Promise<void>
  invite: () => void
}
export const useLobby = () => useContext(Lobby)
const Lobby = createContext<Context>(null!)
const nav = [
  ['home', 'Home', Home],
  ['browse', 'Browse', Compass],
  ['library', 'Library', LibraryBig],
] as const
const guestKey = 'lobby-guest-v1'
export default function Shell({ children, games }: { children: React.ReactNode; games: Game[] }) {
  const { route = [] } = useParams<{ route?: string[] }>()
  const [page = 'home', id = ''] = route
  const router = useRouter()
  const [lib, setLib] = useState<Library>({}),
    [user, setUser] = useState<Profile | null>(null),
    [developer, setDeveloper] = useState<boolean>(),
    [admin, setAdmin] = useState(false),
    [logged, setLogged] = useState(false),
    [ready, setReady] = useState(false)
  const [popup, open] = useState(''),
    [notice, toast] = useState(''),
    [query, search] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  const [transfer, offer] = useState<Library | null>(null)
  const reloadId = useRef(0)
  const reload = useCallback(async () => {
    const request = ++reloadId.current
    try {
      const [guest, me] = await Promise.all([
        get<Library>(guestKey)
          .then((value) => value ?? {})
          .catch(() => ({})),
        cloud ? api('me') : null,
      ])
      if (request !== reloadId.current) return
      setDeveloper(me?.profile && typeof me.developer === 'boolean' ? me.developer : undefined)
      setAdmin(!!me?.admin)
      setLogged(!!me?.logged)
      setUser(me?.profile || null)
      setLib(me?.profile ? me.library : guest)
      if (me?.logged && !me.profile) open('account')
      offer(null)
      if (
        !me?.developer &&
        me?.profile &&
        Object.keys(guest).length &&
        !localStorage.getItem('skip-import-' + me.profile.id)
      )
        offer(guest)
    } catch (err) {
      toast(message(err))
    } finally {
      if (request === reloadId.current) setReady(true)
    }
  }, [])
  useEffect(() => {
    reload()
    if (new URLSearchParams(location.search).get('auth') === 'failed')
      toast('Sign in failed. Request a fresh link.')
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') open('')
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        open('search')
      }
    }
    window.addEventListener('keydown', keys)
    const subscription = auth()?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        reloadId.current++
        setLogged(false)
        offer(null)
        open('')
        setDeveloper(undefined)
        setUser(null)
        setAdmin(false)
        setLib({})
        setReady(false)
      }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(reload, 0)
    })
    const modes = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('lobby-mode') : null
    if (modes) modes.onmessage = reload
    return () => {
      modes?.close()
      window.removeEventListener('keydown', keys)
      subscription?.data.subscription.unsubscribe()
    }
  }, [reload])
  useEffect(() => {
    open('')
    search('')
    window.scrollTo(0, 0)
  }, [page, id])
  useEffect(() => {
    const el = modal.current
    if (popup && popup !== 'menu') el?.showModal()
    else el?.close()
  }, [popup])
  useEffect(() => {
    const t = setTimeout(() => toast(''), 3300)
    return () => clearTimeout(t)
  }, [notice])
  const patch = useCallback(
    (g: Game, p: RecordData) => {
      const change = (l: Library = {}) => ({ ...l, [g.slug]: { ...l[g.slug], ...p } })
      setLib(change)
      if (!user) update<Library>(guestKey, change).catch(() => toast('Browser storage is unavailable.'))
      else if (p.favorite !== undefined || 'save' in p)
        api('library', { slug: g.slug, ...p }).catch((err) => {
          toast(message(err))
          reload()
        })
    },
    [user, reload],
  )
  const playable = games.filter((g) => g.status === 'published')
  const matches = playable.filter((g) =>
    [g.title, ...g.categories].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  )
  const links = nav.map(([key, title, Icon]) => (
    <Link
      key={key}
      prefetch
      href={key === 'home' ? '/' : '/' + key}
      aria-current={page === key ? 'page' : undefined}
    >
      <Icon size={18} />
      {title}
    </Link>
  ))
  function account() {
    open('account')
  }
  async function logout() {
    try {
      const { error } = await auth()!.auth.signOut({ scope: 'local' })
      if (error) throw error
      reloadId.current++
      setDeveloper(undefined)
      setAdmin(false)
      setUser(null)
      setLib({})
      setLogged(false)
      offer(null)
      location.replace('/')
    } catch {
      open('')
      toast('Could not sign out. Check your connection and try again.')
    }
  }
  async function invite() {
    const url = location.origin + '/signup'
    try {
      await navigator.clipboard.writeText(url)
      toast('Sign-up link copied')
    } catch {
      window.prompt('Copy this sign-up link', url)
    }
  }
  return (
    <MotionConfig reducedMotion="user">
      <Lobby.Provider
        value={{
          lib,
          games: playable,
          upcoming: games.filter((g) => g.status === 'soon'),
          ready,
          user,
          logged,
          admin,
          developer,
          patch,
          toast,
          reload,
          account,
          logout,
          invite,
        }}
      >
        <header>
          <div className="wrap bar">
            <Link href="/" prefetch className="logo" aria-label="Lobby home">
              <img src="/icon.svg" width="36" height="36" alt="" />
              Lobby
            </Link>
            <nav>{links}</nav>
            <div className="tools flex items-center gap-3">
              <button
                className="icon search"
                aria-label="Search games"
                onClick={() => {
                  search('')
                  open('search')
                }}
              >
                <Search size={22} />
              </button>
              <span className="divider" />
              {cloud && !ready ? (
                <span className="avatar" aria-hidden="true" />
              ) : cloud && !logged ? (
                <>
                  <button className="signin" onClick={account}>
                    Sign in
                  </button>
                  {page !== 'signup' && (
                    <Link className="join" href="/signup">
                      Create account
                    </Link>
                  )}
                </>
              ) : (
                <button aria-label="Profile menu" className="avatar" onClick={() => open('menu')}>
                  {user ? <img src={user.avatar} alt={user.username} /> : <UserRound size={20} />}
                </button>
              )}
              {popup === 'menu' && (
                <>
                  <button className="scrim" aria-label="Close menu" onClick={() => open('')} />
                  <div className="menu" onClick={() => open('')}>
                    <strong>
                      {user?.username || (logged ? 'Finish your profile' : 'Guest player')}
                    </strong>
                    {user ? (
                      <Link href={'/profile/' + user.username}>
                        <UserRound />
                        My profile
                      </Link>
                    ) : (
                      <Link href="/library">
                        <LibraryBig />
                        My library
                      </Link>
                    )}
                    <Link href="/settings">
                      <Settings />
                      Settings
                    </Link>
                    {admin && (
                      <Link href="/admin">
                        <Shield />
                        Admin dashboard
                      </Link>
                    )}
                    {logged && (
                      <>
                        <button onClick={invite}>
                          <Link2 />
                          Copy sign-up link
                        </button>
                        <button onClick={logout}>
                          <LogOut />
                          Sign out
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <main className="wrap">
          {transfer && user && (
            <div className="transfer">
              <p>Bring your guest favorites, history and saves into this account?</p>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await api('import', { library: transfer })
                    await set(guestKey, {})
                    offer(null)
                    await reload()
                  } catch (e) {
                    toast(message(e))
                  }
                }}
              >
                Transfer
              </button>
              <button
                onClick={() => {
                  localStorage.setItem('skip-import-' + user.id, '1')
                  offer(null)
                }}
              >
                Skip
              </button>
            </div>
          )}
          {children}
        </main>
        <nav className="mobile">{links}</nav>
        <dialog
          ref={modal}
          onCancel={() => open('')}
          onClick={(e) => {
            if (e.target === modal.current) open('')
          }}
          aria-label={popup === 'search' ? 'Search games' : 'Account'}
        >
          <div className="dialogBody">
            <button className="close icon" onClick={() => open('')} aria-label="Close">
              <X />
            </button>
            {popup === 'search' && (
              <>
                <h2>Search games</h2>
                <input
                  ref={(el) => {
                    if (el) setTimeout(() => el.focus(), 20)
                  }}
                  placeholder="Search by title or category"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && matches.length) {
                      open('')
                      router.push('/play/' + matches[0].slug)
                    }
                  }}
                />
                {matches.map((g) => (
                  <Link
                    key={g.slug}
                    className="result"
                    onClick={() => open('')}
                    href={'/play/' + g.slug}
                  >
                    <img src={g.thumbnail} alt="" />
                    {g.title}
                    <ChevronRight />
                  </Link>
                ))}
                {!matches.length && <p>No games found.</p>}
              </>
            )}
            {popup === 'account' && <Account close={() => open('')} />}
          </div>
        </dialog>
        {notice && (
          <div role="status" className="toast">
            {notice}
          </div>
        )}
      </Lobby.Provider>
    </MotionConfig>
  )
}
export function PlayPage({ game }: { game: Game }) {
  const { user, developer } = useLobby()
  return <Player key={game.slug + ':' + (user?.id || 'guest') + ':' + developer} game={game} />
}

export function LobbyPage({ page, id }: { page: string; id: string }) {
  const router = useRouter()
  const { ready, logged, user, invite, logout, admin } = useLobby()
  return (
    <>
      {page === 'home' && <HomePage />}
      {page === 'browse' && <Browse />}
      {page === 'library' && <LibraryPage />}
      {page === 'settings' && <SettingsPage />}
      {page === 'signup' && (
        <section className="joinPage">
          {!ready ? (
            <p>Loading…</p>
          ) : logged ? (
            <>
              <h1>Signed in{user ? ' as ' + user.username : ''}</h1>
              <p>Share the sign-up link with friends, or sign out to create another account.</p>
              <button className="primary" onClick={invite}>
                <Link2 />
                Copy sign-up link
              </button>
              <button className="secondary" onClick={logout}>
                Sign out
              </button>
            </>
          ) : cloud ? (
            <Account initialSignup close={() => router.replace('/')} />
          ) : (
            <p>
              Registration is unavailable. <Link href="/">Play as a guest</Link>
            </p>
          )}
        </section>
      )}
      {page === 'profile' && <ProfilePage username={id} />}
      {page === 'admin' && admin && <Admin />}
    </>
  )
}

export function Favorite({ game: g }: { game: Game }) {
  const { lib, patch, ready, toast } = useLobby(),
    on = !!lib[g.slug]?.favorite
  return (
    <button
      className="heart icon"
      disabled={!ready}
      aria-pressed={on}
      title={on ? 'Remove from favorites' : 'Add to favorites'}
      aria-label={(on ? 'Unfavorite ' : 'Favorite ') + g.title}
      onClick={() => {
        patch(g, { favorite: !on })
        toast(on ? 'Removed from favorites' : 'Added to favorites')
      }}
    >
      <Heart size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
function Hero({ list }: { list: Game[] }) {
  const [i, change] = useState(0),
    [paused, pause] = useState(false),
    [autoplay, auto] = useState(true)
  useEffect(() => auto(localStorage.getItem('autoplay') !== 'off'), [])
  const reduced = useReducedMotion(),
    g = list[i % list.length],
    many = list.length > 1
  const start = useRef<number | null>(null)
  useEffect(() => {
    if (!autoplay || reduced || paused || !many) return
    const timer = setTimeout(() => {
      if (!document.hidden) change((i + 1) % list.length)
    }, 10000)
    return () => clearTimeout(timer)
  }, [i, paused, reduced, many, list.length, autoplay])
  const move = (d: number) => change((i + d + list.length) % list.length)
  return (
    <section
      className={'hero ' + g.slug}
      aria-label="Featured games"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={() => pause(false)}
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const delta = (start.current ?? 0) - e.changedTouches[0].clientX
        if (Math.abs(delta) > 60) move(Math.sign(delta))
      }}
    >
      <motion.div
        key={g.slug}
        className="heroArt"
        initial={i === 0 ? false : { opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.48 }}
      >
        <img src={g.cover} fetchPriority="high" alt="" />
        {g.video && autoplay && !reduced && <video autoPlay muted loop playsInline src={g.video} />}
      </motion.div>
      <div className="heroCopy">
        <div className="eyebrow">
          <Star size={15} fill="currentColor" /> Featured <span />{' '}
          <em>
            {g.categories[0]}
            {!g.devices.includes('Touch') ? ' · Keyboard required' : ''}
          </em>
        </div>
        <h1 className={g.title.length > 13 ? 'long' : ''}>
          {g.slug === 'skate' ? (
            <img src="/art/skate-logo.png" alt={g.title} width="374" height="130" />
          ) : (
            g.title
          )}
        </h1>
        <p>{g.description}</p>
        <div className="flex items-center gap-3">
          <Link className="primary" href={'/play/' + g.slug + '?start=1'} prefetch={false}>
            <Play size={19} fill="currentColor" />
            Play now
          </Link>
          <Favorite game={g} />
        </div>
      </div>
      {many && (
        <div className="slider">
          <button className="icon" aria-label="Previous featured game" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <div>
            {list.map((game, n) => (
              <button
                key={game.slug}
                aria-label={'Feature ' + game.title}
                aria-pressed={i === n}
                onClick={() => change(n)}
              >
                <span />
              </button>
            ))}
          </div>
          <button className="icon" aria-label="Next featured game" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  )
}
function Card({ game: g, mode, library }: { game: Game; mode?: string; library?: Library }) {
  const { lib } = useLobby(),
    r = (library || lib)[g.slug],
    soon = g.status === 'soon'
  const reduced = useReducedMotion()
  const [hover, setHover] = useState(false)
  const detail =
    mode === 'recent' && r?.last
      ? 'Last played ' + date(r.last) + (r.best != null ? ' · ' + points(g, r.best) : '')
      : mode === 'most'
        ? elapsed(r?.seconds || 0)
        : mode === 'best'
          ? points(g, r?.best)
          : soon
            ? g.release
              ? date(g.release)
              : 'Coming soon'
            : g.categories.join(' · ')
  const content = (
    <>
      <div className={g.portrait ? 'art portrait' : 'art'}>
        <picture>
          {g.portrait && <source media="(max-width: 600px)" srcSet={g.portrait} />}
          <img loading="lazy" src={g.thumbnail || g.cover} alt="" />
        </picture>
        {hover && g.video && !reduced && <video autoPlay muted playsInline loop src={g.video} />}
        {!soon && (
          <span className="playIcon">
            <Play size={22} fill="currentColor" />
          </span>
        )}
        {(g.patches?.length ?? 0) > 1 && g.notes && <span className="badge">Updated</span>}
      </div>
      <h3>
        {g.title}
        {!g.devices.includes('Touch') && <Monitor size={16} aria-label="Desktop required" />}
      </h3>
      <p>{detail}</p>
    </>
  )
  return (
    <article
      onPointerEnter={(e) => setHover(e.pointerType === 'mouse')}
      onPointerLeave={() => setHover(false)}
    >
      {soon ? (
        content
      ) : (
        <>
          <Link prefetch={false} href={'/play/' + g.slug}>
            {content}
          </Link>
          <Favorite game={g} />
        </>
      )}
    </article>
  )
}
export function Row({
  title,
  list,
  mode,
  library,
  more,
  icon,
}: {
  title: string
  list: Game[]
  mode?: string
  library?: Library
  more?: string
  icon?: React.ReactNode
}) {
  if (!list.length) return null
  return (
    <section>
      <div className="heading">
        <h2>
          {icon}
          {title}
        </h2>
        {more && (
          <Link href={more}>
            View all <ArrowRight size={16} />
          </Link>
        )}
      </div>
      <div className={'cards ' + (mode === 'grid' ? '' : 'rail')}>
        {list.map((g) => (
          <Card key={g.slug} game={g} mode={mode} library={library} />
        ))}
      </div>
    </section>
  )
}
function HomePage() {
  const { games, upcoming, lib } = useLobby()
  const featured = games.filter((g) => g.featured).sort((a, b) => a.featured - b.featured)
  const popular = games
    .filter((g) => g.plays)
    .sort((a, b) => b.plays! - a.plays!)
    .slice(0, 8)
  const releases = (games.length === 1 && lib[games[0].slug]?.last ? [] : [...games])
    .sort((a, b) => b.release.localeCompare(a.release))
    .slice(0, 8)
  return (
    <>
      {!!featured.length && <Hero list={featured} />}
      <Row
        title="Continue playing"
        list={recent(games, lib).slice(0, 6)}
        mode="recent"
        more="/library"
        icon={<Clock3 />}
      />
      <Row title="New releases" list={releases} more="/browse" icon={<Zap fill="currentColor" />} />
      {games.length > 1 && <Row title="Popular games" list={popular} icon={<Flame />} />}
      {games.length > 3 && <Browse embedded />}
      <Row title="Coming soon" list={upcoming} icon={<CalendarDays />} />
      {!games.length && !upcoming.length && <Empty text="No games published yet." />}
    </>
  )
}
function Browse({ embedded = false }) {
  const { games } = useLobby()
  const [filter, choose] = useState('All')
  const options = ['All', ...categories.filter((cat) => games.some((g) => g.categories.includes(cat)))]
  return (
    <section className="browse">
      {embedded ? (
        <h2>
          <LayoutGrid />
          All games
        </h2>
      ) : (
        <h1>Browse games</h1>
      )}
      <div className="filters">
        {options.map((cat) => (
          <button key={cat} aria-pressed={cat === filter} onClick={() => choose(cat)}>
            {cat}
          </button>
        ))}
      </div>
      <div className="cards">
        {games
          .filter((g) => filter === 'All' || g.categories.includes(filter))
          .map((g) => (
            <Card key={g.slug} game={g} />
          ))}
      </div>
    </section>
  )
}
export function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <LibraryBig size={40} />
      <h2>{text}</h2>
      <Link className="primary" href="/browse">
        Browse games
      </Link>
    </div>
  )
}
function LibraryPage() {
  const { games, lib, user, ready } = useLobby(),
    played = recent(games, lib),
    favorites = games.filter((g) => lib[g.slug]?.favorite)
  return (
    <>
      <h1>Your library</h1>
      {ready && !user && <p>Saved on this device.</p>}
      <Row title="Favorites" icon={<Heart />} list={favorites} />
      <Row title="Recently played" icon={<Clock3 />} list={played} mode="recent" />
      <Row
        title="Most played"
        icon={<Play />}
        list={[...played].sort((a, b) => (lib[b.slug].seconds || 0) - (lib[a.slug].seconds || 0))}
        mode="most"
      />
      {ready && !played.length && !favorites.length && (
        <Empty text="Play a game or tap a heart to save it here." />
      )}
    </>
  )
}
