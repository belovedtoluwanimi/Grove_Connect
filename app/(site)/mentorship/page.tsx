import type { Metadata } from 'next'
import { WaitlistForm } from '@/components/site/forms'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = { title: 'Mentorship', description: 'One-to-one guidance from experienced Grove creators and engineers. Join the waitlist.', alternates: { canonical: '/mentorship' } }

export default function MentorshipPage() {
  return (
    <section className="relative isolate container-page pb-24 pt-14 md:pt-24">
        <PageGlow palette="warm" />
      <p className="eyebrow text-sun-400">Coming soon</p>
      <h1 className="display mt-8 max-w-[15ch] text-display-lg"><KineticText text="Learn from someone *a few steps ahead.*" delay={0.1} /></h1>
      <div className="mt-12 grid gap-12 md:grid-cols-12">
        <p className="text-lg leading-relaxed text-paper/80 md:col-span-6">
          Grove Mentorship will pair you with an experienced creator or engineer for focused one-to-one sessions: portfolio reviews, career decisions, pricing your work, or getting unstuck on a project. We’re
          opening it in small groups so every match is a good one.
        </p>
        <div className="md:col-span-5 md:col-start-8">
          <p className="display text-2xl">Be first in line</p>
          <p className="mb-6 mt-2 text-mute">We’ll email you when the first group opens.</p>
          <WaitlistForm list="mentorship" />
        </div>
      </div>
    </section>
  )
}
