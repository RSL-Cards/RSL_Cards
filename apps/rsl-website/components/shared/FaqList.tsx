import { ChevronDown } from 'lucide-react'
import type { Faq } from './faqs'

// Questions are real h3 headings inside <summary>, so the Q&A structure is
// visible to crawlers and answer engines even while collapsed.
export default function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="mt-8 max-w-3xl divide-y divide-white/10 border-y border-white/10">
      {faqs.map((faq) => (
        <details key={faq.question} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-white focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
            <h3 className="text-base font-bold sm:text-lg">{faq.question}</h3>
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
          <p className="pb-5 leading-relaxed text-neutral-300">{faq.answer}</p>
        </details>
      ))}
    </div>
  )
}
