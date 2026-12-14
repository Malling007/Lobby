import { notFound, redirect } from 'next/navigation'
import { publicCatalog, identity } from '../../../lib/server'
import { LobbyPage, PlayPage } from '../../Shell'
import { cloud } from '../../../lib/model'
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
  if (page === 'play') {
    const game = (await publicCatalog()).find((g) => g.slug === id && g.status === 'published')
    if (!game) notFound()
    return <PlayPage game={game} />
  }
  return <LobbyPage page={page} id={id} />
}
