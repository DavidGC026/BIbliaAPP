import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Source_Serif_4, Noto_Serif_Hebrew } from 'next/font/google'
import { ThemeProvider } from '@/components/theme-provider'
import { getAppUrl } from '@/lib/app-url'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})
const sourceSerif = Source_Serif_4({
  variable: '--font-source-serif',
  subsets: ['latin', 'greek'],
  axes: ['opsz'],
})
const notoHebrew = Noto_Serif_Hebrew({
  variable: '--font-hebrew',
  subsets: ['hebrew'],
  weight: ['400', '600'],
})

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: 'BibliaAPP · Lectura y estudio bíblico',
  description:
    'Lee y escucha la Biblia, compara versiones y guarda tus notas de estudio.',
  icons: {
    icon: [
      {
        url: '/logo.png',
      }
    ],
    apple: '/logo.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Sin esto el teclado virtual solo encoge el viewport visual: el layout
  // (y por tanto 100dvh) no reflowa y el área de escritura queda debajo del
  // teclado. Con resizes-content el contenido se reajusta al abrirlo.
  interactiveWidget: 'resizes-content',
  // Requisito para que env(safe-area-inset-*) devuelva valores reales; el CSS
  // ya los usa en header, tabbar y hojas inferiores.
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} ${notoHebrew.variable} bg-background`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          themes={[
            'light',
            'dark',
            'sepia',
            'sepia-dark',
            'midnight',
            'forest',
            'lavender',
            'dvg',
            'ubg',
          ]}
        >
          {children}
        </ThemeProvider>
        {process.env.NODE_ENV === 'production' && process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
