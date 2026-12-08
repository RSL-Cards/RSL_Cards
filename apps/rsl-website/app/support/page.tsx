import type { Metadata } from 'next'
import { Mail } from 'lucide-react'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { Section, SectionHeading } from '@/components/shared/Section'
import { SUPPORT_EMAIL } from '@/components/shared/site'
import FaqList from '@/components/shared/FaqList'
import JsonLd from '@/components/shared/JsonLd'
import { supportFaqs } from '@/components/shared/faqs'
import { breadcrumbJsonLd, faqPageJsonLd, pageMetadata } from '@/components/shared/seo'
import SupportForm from './SupportForm'

export const metadata: Metadata = pageMetadata({
  title: 'Support & FAQ',
  description:
    'Answers to common RSL Cards questions about access, accounts, mobile and web, expenses, and reports, plus how to reach the RSL team.',
  path: '/support',
})

export default function SupportPage() {
  return (
    <main className="min-h-screen bg-ink text-white">
      <JsonLd data={[faqPageJsonLd(supportFaqs, '/support'), breadcrumbJsonLd([{ name: 'Support', path: '/support' }])]} />
      <Header />

      <section className="surface-grid border-b border-line pt-24 sm:pt-28">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-5 lg:px-8 lg:pb-20 lg:pt-16">
          <SectionHeading as="h1" eyebrow="Support" title="Help with your day-to-day RSL questions.">
            <p>
              Find answers below, email{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-white underline underline-offset-4">
                {SUPPORT_EMAIL}
              </a>
              , or use Help &amp; Support in the app.
            </p>
          </SectionHeading>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-8 inline-flex items-center gap-2 bg-rslRed px-7 py-3.5 text-base font-black text-white transition hover:bg-white hover:!text-black"
          >
            <Mail className="h-5 w-5" /> Email Support
          </a>
        </div>
      </section>

      <Section>
        <SectionHeading title="Frequently asked questions" />
        <FaqList faqs={supportFaqs} />
      </Section>

      <Section className="bg-black">
        <div className="grid gap-10 lg:grid-cols-2">
          <SectionHeading title="Send us a message.">
            <p>Prefer a form? Tell us what you need and we&apos;ll reply by email.</p>
          </SectionHeading>
          <SupportForm />
        </div>
      </Section>

      <Footer />
    </main>
  )
}
