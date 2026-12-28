import type { Metadata } from 'next'
import './globals.css'
import './launch.css'
import './grove.css'
import './one.css'
import './desk.css'
import './advanced.css'
import './hackathon.css'
import './clinic.css'
import './v9.css'

export const metadata: Metadata = {
  title: 'HERDORA | Livestock Management',
  description:
    'Track livestock with HERDORA One. Bring farm observations, vet visits and clinic callbacks together. Try a sample farm or run the clinic desk.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('herdora.appearance')==='night')document.documentElement.dataset.light='night'}catch{}",
          }}
        />
        <link
          rel="preload"
          href="/grove.woff?v=1"
          as="font"
          type="font/woff"
          crossOrigin="anonymous"
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  )
}
