import { publicCatalog } from '../../lib/server'
import Shell from '../Shell'

export default async function LobbyLayout({ children }: { children: React.ReactNode }) {
  return <Shell games={await publicCatalog()}>{children}</Shell>
}
