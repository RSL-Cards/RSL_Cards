import { OFFLINE_CAPTURE_VERIFIED } from './site'
import { SITE_DEFINITION } from './seo'

export type Faq = { question: string; answer: string }

// Every answer restates something the site already says. Do not add claims here
// (pricing, integrations, platforms) until they appear in the page copy.

// General product questions, shown on the home page.
export const productFaqs: Faq[] = [
  {
    question: 'What is RSL Cards?',
    answer: SITE_DEFINITION,
  },
  {
    question: 'Who is RSL Cards for?',
    answer:
      'RSL is built for card dealers working with sports cards and TCG, whether a show is about growing a business or about the relationships and experience.',
  },
  {
    question: 'What can I do in the RSL mobile app?',
    answer:
      'Record purchases, sales, and expenses, check your inventory and recorded costs, review your card history, and check your performance and show logs at a show or wherever the day takes you. A card scanner is available to help with card entry.',
  },
  {
    question: 'What does the RSL web dashboard show?',
    answer:
      'The web dashboard shows your inventory, purchases, sales, and expenses in one connected workspace, with revenue, cost of cards sold, recorded expenses, net profit, and profit margin for daily, weekly, monthly, or custom reporting periods.',
  },
  {
    question: 'Do purchases recorded on mobile show up on the web?',
    answer:
      'Yes. Purchases and sales recorded on mobile flow into your web reports, and the same account works on your phone and laptop.',
  },
  {
    question: 'What is Ask RSL?',
    answer:
      'Ask RSL lets you ask questions about your business from the mobile app or web dashboard, such as "How many cards do I have?" or "What was my profit for this show?"',
  },
  {
    question: 'How do I get access to RSL Cards?',
    answer:
      "Request access at rslcards.com/request-access. RSL is welcoming dealers in stages; if your request is approved, you'll receive an email invitation to finish setting up your account. Dealers anywhere can request access.",
  },
]

// Account and day-to-day questions, shown on the support page.
export const supportFaqs: Faq[] = [
  {
    question: 'How do I get access?',
    answer:
      "Submit a request with your name, email, and dealer type. We review requests as we bring dealers onto RSL. If approved, you'll receive an invitation to finish setting up your account.",
  },
  {
    question: 'Do I need separate accounts for mobile and web?',
    answer: 'No. Your approved RSL account works across both.',
  },
  {
    question: 'Can I request access outside Kansas City?',
    answer: 'Yes. Dealers anywhere can request access. Kansas City is our starting community, not an access restriction.',
  },
  {
    question: 'Is RSL for sports cards or TCG?',
    answer: 'RSL is built for dealers working with sports cards and TCG.',
  },
  {
    question: 'Can I record expenses?',
    answer: 'Yes. Record expenses such as show fees, shipping, and supplies to include recorded costs in your profit reporting.',
  },
  {
    question: 'Does the mobile app include reports?',
    answer: 'Yes. Mobile provides performance views and daily logs. The web app offers a more expansive layout for financial review.',
  },
  ...(OFFLINE_CAPTURE_VERIFIED
    ? [
        {
          question: 'Can I use RSL without internet?',
          answer:
            'You can preload inventory and record purchases offline. Full card identification may require a connection.',
        },
      ]
    : []),
]
