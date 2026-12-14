import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/geist'
import './styles.css'
export const metadata: Metadata = {
  title: 'Lobby • Play games',
  description: 'Original arcade games. Play instantly on your phone or desktop.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/apple.png' },
  appleWebApp: { capable: true, title: 'Lobby', statusBarStyle: 'black-translucent' },
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#101012',
  viewportFit: 'cover',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
