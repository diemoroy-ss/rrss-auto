import type { Metadata } from 'next'
import { Fraunces, DM_Mono, Plus_Jakarta_Sans, Work_Sans, Space_Mono } from 'next/font/google'
import './globals.css'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  axes: ['opsz'],
  style: ['normal', 'italic'],
})

const dmMono = DM_Mono({
  subsets: ['latin'],
  variable: '--font-dm-mono',
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
})

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  weight: ['300', '400', '500'],
})

const workSans = Work_Sans({
  subsets: ['latin'],
  variable: '--font-work-sans',
  weight: ['400', '500', '600', '700'],
})

const spaceMono = Space_Mono({
  subsets: ['latin'],
  variable: '--font-space-mono',
  weight: ['400', '700'],
})

export const metadata: Metadata = {
  title: 'SocialPilot — Ecosistema SaaS de Marketing, Carta QR y Fidelización',
  description: 'Tu negocio necesita crecer, no perder horas creando publicaciones. Administra SocialPilot Marketing, Carta QR y Fideliza desde una sola cuenta y catálogo central.',
  metadataBase: new URL('https://socialpilot.cl'),
  icons: {
    icon: [
      { url: '/favicon.svg?v=7', type: 'image/svg+xml' },
      { url: '/icon-192.png?v=7', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png?v=7', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.svg?v=7',
    apple: '/apple-touch-icon.png?v=7',
  },
  manifest: '/site.webmanifest?v=7',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SocialPilot',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  openGraph: {
    title: 'SocialPilot — Ecosistema SaaS de Marketing, Carta QR y Fidelización',
    description: 'Herramientas digitales autónomas para negocios: automatización de contenido comercial, carta digital QR y fidelización de clientes.',
    url: 'https://socialpilot.cl',
    siteName: 'SocialPilot by Santisoft',
    images: [{ url: '/icon-512.png?v=7', width: 512, height: 512 }],
    locale: 'es_CL',
    type: 'website',
  },
  alternates: {
    canonical: 'https://socialpilot.cl',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
}

import { ThemeProvider } from '../contexts/ThemeContext'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://socialpilot.cl/#organization',
      name: 'SocialPilot by Santisoft',
      legalName: 'LEZCOM SpA',
      taxID: '76.581.893-1',
      url: 'https://socialpilot.cl',
      logo: 'https://socialpilot.cl/icon-512.png',
      sameAs: [
        'https://santisoft.cl',
        'https://www.instagram.com/santisoftai/',
        'https://www.facebook.com/santisoft',
        'https://www.youtube.com/@Santisoftai',
      ],
    },
    {
      '@type': 'SoftwareApplication',
      name: 'SocialPilot',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: 'https://socialpilot.cl',
      provider: {
        '@id': 'https://socialpilot.cl/#organization',
      },
      description:
        'Plataforma SaaS modular para empresas y comercios: SocialPilot Marketing (contenido y programación de redes), SocialPilot Carta QR (carta digital gastronómica) y SocialPilot Fideliza (programa de lealtad y sellos digitales).',
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'CLP',
        lowPrice: '14990',
        highPrice: '149990',
      },
    },
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" data-theme="light" className={`light ${fraunces.variable} ${dmMono.variable} ${plusJakartaSans.variable} ${workSans.variable} ${spaceMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700;800&family=Instrument+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Young+Serif&display=swap"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}

