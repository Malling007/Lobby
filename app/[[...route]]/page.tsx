import { notFound, redirect } from 'next/navigation'
import { catalog, identity } from '../../lib/server'
import Shell from '../Shell'
import { cloud } from '../../lib/model'
type Props = { params: Promise<{ route?: string[] }> }
export default async function Page({ params }: Props) {
  const { route = [] } = await params
  const [page = 'home', id = ''] = route
  if (
    route.length > 2 ||
    !['home', 'browse', 'library', 'settings', 'signup', 'admin', 'play', 'profile'].includes(page) ||
    !!id !== ['profile', 'play'].includes(page)
  )
    notFound()
  if (page === 'admin' && (!cloud || !(await identity()).admin)) redirect('/')
  const games = await catalog()
  if (page === 'play' && !games.some((g) => g.slug === id && g.status === 'published')) notFound()
  return <Shell page={page} id={id} games={games} />
}
