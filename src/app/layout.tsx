import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from './providers'
import { ServiceWorker } from '@/components/ServiceWorker'

export const metadata: Metadata = {
  title: {
    default: 'SlimPath',
    template: '%s · SlimPath',
  },
  description: 'Tracke dein Gewicht, setze Ziele und verfolge deinen Fortschritt mit der Community.',
}

export const viewport: Viewport = {
  themeColor: '#10b981',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="bg-slate-900 text-slate-50 min-h-screen">
        <Providers>{children}</Providers>
        <ServiceWorker />
      </body>
    </html>
  )
}
