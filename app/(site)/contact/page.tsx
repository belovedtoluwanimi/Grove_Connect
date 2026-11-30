import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { ContactForm } from '@/components/site/forms'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = { title: 'Contact', description: 'Questions about courses, teaching, payments or partnerships? Talk to the Grove Connect team.', alternates: { canonical: '/contact' } }

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams
  return (
    <section className="relative isolate container-page pb-24 pt-14 md:pt-24">
        <PageGlow palette="full" />
      <div className="grid gap-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="eyebrow text-grove-300">Contact</p>
          <h1 className="display mt-8 text-display-lg"><KineticText text="Talk to *us.*" delay={0.1} /></h1>
          <p className="mt-6 text-lg leading-relaxed text-paper/80">Course questions, payment issues, teaching, partnerships — send a message and a real person on the Grove team will reply, usually within two working days.</p>
          <dl className="mt-12 space-y-6 border-t hairline pt-8 text-sm">
            <div><dt className="eyebrow text-mute">Email</dt><dd className="mt-1"><a href={`mailto:${SITE.email}`} className="underline underline-offset-4">{SITE.email}</a></dd></div>
            <div><dt className="eyebrow text-mute">Partnerships</dt><dd className="mt-1"><a href={`mailto:${SITE.partnersEmail}`} className="underline underline-offset-4">{SITE.partnersEmail}</a></dd></div>
            <div><dt className="eyebrow text-mute">Based in</dt><dd className="mt-1">{SITE.location}</dd></div>
          </dl>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <ContactForm defaultTopic={topic} />
        </div>
      </div>
    </section>
  )
}
