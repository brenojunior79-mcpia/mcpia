import type { Metadata, Viewport } from 'next'
import './globals.css'
import InstallPrompt from '@/components/InstallPrompt'
import ProtegeArrasto from '@/components/layout/ProtegeArrasto'

// Evita o aluno dar zoom sem querer (pinca ou toque duplo) e a tela ficar cortada nas laterais
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false }

export const metadata: Metadata = {
  title: 'Plataforma Cristão Prospero',
  description: 'Gere vídeos e ebooks com IA para escalar no Facebook Ads',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon-32.png',
    apple: '/apple-touch-icon.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/tabler/tabler-subset.woff2?v=4" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* So os icones usados (uns 12 KB em vez de 700 KB). O conjunto completo continua em tabler-icons.css; se um icone novo nao aparecer, gere de novo o tabler-subset (ver public/fonts/tabler/LEIA-ME.txt). */}
        <link rel="stylesheet" href="/fonts/tabler/tabler-subset.css?v=4" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#5b4ef8" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Cristão Próspero" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('mcpia_theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}`,
          }}
        />
      </head>
      <body>
        <ProtegeArrasto />
        {children}
        <InstallPrompt />
      </body>
    </html>
  )
}
