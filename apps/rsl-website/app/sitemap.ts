import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/components/shared/seo'

// Public, indexable pages. Keep in sync with app/ routes and public/llms.txt.
const routes: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/mobile-app', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/web-app', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/request-access', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/support', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/about', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/terms&conditions', priority: 0.3, changeFrequency: 'yearly' },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map(({ path, priority, changeFrequency }) => ({
    // Next.js writes <loc> verbatim, so XML-escape the `&` in /terms&conditions.
    url: absoluteUrl(path).replace(/&/g, '&amp;'),
    changeFrequency,
    priority,
  }))
}
