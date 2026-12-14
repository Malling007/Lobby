import Link from 'next/link'
export default function Missing() {
  return (
    <main className="empty">
      <h1>Page unavailable</h1>
      <Link className="primary" href="/">
        Return to Lobby
      </Link>
    </main>
  )
}
