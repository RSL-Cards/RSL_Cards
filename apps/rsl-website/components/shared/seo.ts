import type { Metadata } from 'next'
import { APP_STORE_URL, LOGIN_URL, SUPPORT_EMAIL } from './site'

export const SITE_URL = 'https://rslcards.com'
export const SITE_NAME = 'RSL Cards'
export const SITE_TAGLINE = 'The operating system for card dealers'
export const APP_STORE_ID = '6796585607'
export const LOGO_PATH = '/rslicon-square.jpeg'

// 1200x630 share card (generated from public/rsl-logo.jpeg).
export const OG_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'RSL Cards logo with the tagline: The operating system for card dealers',
  type: 'image/png',
}

// One factual definition reused by the page copy, metadata, JSON-LD and llms.txt,
// so search and answer engines all see the same description of the product.
export const SITE_DEFINITION =
  'RSL Cards is the operating system for card dealers: a mobile app and web dashboard that sports card and TCG dealers use to record purchases, sales, and expenses, keep track of inventory and recorded costs, and review sales, expenses, and profit reports.'

export const absoluteUrl = (path = '/') => new URL(path, SITE_URL).toString()

/**
 * Per-page metadata with a canonical URL and matching Open Graph / Twitter fields.
 * Next.js replaces (not merges) a parent's `openGraph`/`twitter` objects, so the
 * share image is repeated on every page here.
 */
export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string
  description: string
  path: string
  absoluteTitle?: boolean
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    // Set per page (not in the root layout) so the 404 page keeps Next.js's noindex alone.
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_US',
      url: path,
      title: fullTitle,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }],
    },
  }
}

type JsonLdNode = Record<string, unknown>

export const ORGANIZATION_ID = `${SITE_URL}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`
export const SOFTWARE_ID = `${SITE_URL}/#software`

export function organizationJsonLd(): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: absoluteUrl(LOGO_PATH), width: 512, height: 512 },
    slogan: SITE_TAGLINE,
    description:
      'RSL Cards builds software for sports card and TCG dealers. Rooted in Kansas City, built for card dealers everywhere.',
    email: SUPPORT_EMAIL,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: SUPPORT_EMAIL,
      url: absoluteUrl('/support'),
      availableLanguage: 'English',
    },
    ...(APP_STORE_URL ? { sameAs: [APP_STORE_URL] } : {}),
  }
}

export function websiteJsonLd(): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DEFINITION,
    inLanguage: 'en-US',
    publisher: { '@id': ORGANIZATION_ID },
  }
}

const featureList = [
  'Record purchases, sales, and expenses',
  'Inventory with recorded costs',
  'Card scanner to help with card entry',
  'Sales, expense, and profit reporting with daily, weekly, monthly, or custom periods',
  'Ask RSL questions about your inventory and show profit',
  'One account across mobile and web',
]

// No `offers` or `aggregateRating`: the site states no pricing and has no public reviews.
export function softwareApplicationJsonLd(): JsonLdNode {
  return {
    '@type': 'SoftwareApplication',
    '@id': SOFTWARE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DEFINITION,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'iOS, Android, Web',
    featureList,
    image: absoluteUrl(LOGO_PATH),
    publisher: { '@id': ORGANIZATION_ID },
    audience: { '@type': 'BusinessAudience', audienceType: 'Sports card and TCG dealers' },
  }
}

export function mobileApplicationJsonLd(): JsonLdNode {
  return {
    '@type': 'MobileApplication',
    '@id': `${SITE_URL}/mobile-app#app`,
    name: SITE_NAME,
    alternateName: `${SITE_NAME} Mobile App`,
    url: absoluteUrl('/mobile-app'),
    description:
      'The RSL Cards mobile app lets card dealers record purchases, sales, and expenses, check inventory and recorded costs, use a card scanner for card entry, and review performance and show logs at a show or wherever the day takes them. An approved RSL account is required.',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'iOS, Android',
    image: absoluteUrl(LOGO_PATH),
    publisher: { '@id': ORGANIZATION_ID },
    isPartOf: { '@id': SOFTWARE_ID },
    ...(APP_STORE_URL ? { downloadUrl: APP_STORE_URL, installUrl: APP_STORE_URL } : {}),
  }
}

export function webApplicationJsonLd(): JsonLdNode {
  return {
    '@type': 'WebApplication',
    '@id': `${SITE_URL}/web-app#app`,
    name: `${SITE_NAME} Web Dashboard`,
    url: absoluteUrl('/web-app'),
    description:
      'The RSL Cards web dashboard is where card dealers review inventory, purchases, sales, and expenses, with revenue, cost of cards sold, recorded expenses, net profit, and profit margin over daily, weekly, monthly, or custom periods.',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web browser',
    browserRequirements: 'Requires a modern web browser and an approved RSL account.',
    potentialAction: { '@type': 'UseAction', target: LOGIN_URL },
    publisher: { '@id': ORGANIZATION_ID },
    isPartOf: { '@id': SOFTWARE_ID },
  }
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLdNode {
  const trail = [{ name: 'Home', path: '/' }, ...items]
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export function faqPageJsonLd(faqs: { question: string; answer: string }[], path: string): JsonLdNode {
  return {
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  }
}
