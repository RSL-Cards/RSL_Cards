import type { MetadataRoute } from 'next'
import { APP_STORE_ID, SITE_DEFINITION, SITE_NAME } from '@/components/shared/seo'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} - The Operating System for Card Dealers`,
    short_name: SITE_NAME,
    description: SITE_DEFINITION,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#050505',
    theme_color: '#050505',
    categories: ['business', 'finance', 'productivity'],
    lang: 'en-US',
    icons: [
      { src: '/favicon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
      { src: '/rslicon-square.jpeg', sizes: '512x512', type: 'image/jpeg', purpose: 'any' },
    ],
    related_applications: [
      { platform: 'itunes', url: `https://apps.apple.com/app/id${APP_STORE_ID}`, id: APP_STORE_ID },
    ],
    prefer_related_applications: false,
  }
}
