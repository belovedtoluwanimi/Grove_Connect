import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { ContactForm } from '@/components/site/forms'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'
import { LEARNER_FAQ } from '@/lib/faq'

export const metadata: Metadata = { title: 'Help & support', description: 'Answers to common questions about courses, payments, access and certificates — or send a message to support.', alternates: { canonical: '/contact' } }

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams
  return (
    <section className="relative isolate container-page pb-24 pt-14 md:pt-24">
      <PageGlow palette="full" />
      <div className="grid gap-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="eyebrow text-grove-300">Help &amp; support</p>
          <h1 className="display mt-8 text-display-lg"><KineticText text="How can we *help?*" delay={0.1} /></h1>
          <p className="mt-6 text-lg leading-relaxed text-paper/80">Check the quick answers below. Still stuck with a course, a payment or your account? Send a message and we’ll reply within two working days.</p>
          <dl className="mt-10 divide-y divide-white/10 border-y hairline">
            {LEARNER_FAQ.map(({ q, a }) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  <dt>{q}</dt>
                  <span aria-hidden className="text-xl text-mute transition-transform group-open:rotate-45">+</span>
                </summary>
                <dd className="mt-3 text-sm leading-relaxed text-mute">{a}</dd>
              </details>
            ))}
          </dl>
          <p className="mt-8 text-sm text-mute">
            Or email <a href={`mailto:${SITE.email}`} className="text-paper underline underline-offset-4">{SITE.email}</a>
          </p>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <ContactForm defaultTopic={topic} />
        </div>
      </div>
    </section>
  )
}
