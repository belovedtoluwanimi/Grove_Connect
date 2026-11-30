import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = { title: 'Careers', description: 'Work with Grove Connect in Kwara and remotely.', alternates: { canonical: '/careers' } }

export default function CareersPage() {
  return (
    <section className="relative isolate container-page pb-24 pt-14 md:pt-24">
        <PageGlow palette="full" />
      <p className="eyebrow text-grove-300">Careers</p>
      <h1 className="display mt-8 max-w-[16ch] text-display-lg"><KineticText text="Help build *Grove.*" delay={0.1} /></h1>
      <div className="mt-12 grid gap-12 md:grid-cols-12">
        <div className="space-y-6 text-lg leading-relaxed text-paper/80 md:col-span-7">
          <p>We’re a small team, so we don’t have open roles listed right now. We do hear from people we end up working with — engineers, designers, video editors, community organisers and tutors.</p>
          <p>If that’s you, send a short note and links to your best work. Tell us what you’d want to build at Grove.</p>
        </div>
        <div className="md:col-span-4 md:col-start-9">
          <p className="eyebrow text-mute">Write to</p>
          <a href={`mailto:${SITE.careersEmail}?subject=Working%20at%20Grove`} className="display mt-3 block break-all text-2xl underline decoration-current/30 underline-offset-4 hover:decoration-current">{SITE.careersEmail}</a>
          <p className="mt-6 text-sm text-mute">Want to teach rather than join the team? <a href="/teach" className="text-paper underline underline-offset-4">Teach on Grove</a>.</p>
        </div>
      </div>
    </section>
  )
}
