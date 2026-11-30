import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { ButtonLink } from '@/components/ui/button'
import { WaitlistForm } from '@/components/site/forms'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = { title: 'Community', description: 'Share work, find collaborators and learn alongside other Grove creators.', alternates: { canonical: '/community' } }

export default function CommunityPage() {
  return (
    <section className="relative isolate container-page pb-24 pt-14 md:pt-24">
        <PageGlow palette="full" />
      <p className="eyebrow text-grove-300">Grove Community</p>
      <h1 className="display mt-8 max-w-[14ch] text-display-lg"><KineticText text="Nobody grows *alone.*" delay={0.1} /></h1>
      <div className="mt-12 grid gap-12 md:grid-cols-12">
        <div className="space-y-6 text-lg leading-relaxed text-paper/80 md:col-span-6">
          <p>Grove started as a group of friends making things together. The community is where that continues: share what you’re working on, get honest feedback, find people to collaborate with, and ask the questions courses don’t cover.</p>
          <p>Until our members’ space opens, the fastest way to be part of Grove is to watch, comment and learn with us on Grove+.</p>
        </div>
        <div className="space-y-8 md:col-span-5 md:col-start-8">
          {SITE.discordUrl ? (
            <div>
              <p className="display text-2xl">Join us on Discord</p>
              <p className="mt-2 text-mute">Introduce yourself in #welcome and share what you’re making.</p>
              <a href={SITE.discordUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center bg-grove-500 px-6 font-medium text-ink hover:bg-grove-400">Open Discord</a>
            </div>
          ) : (
            <div>
              <p className="display text-2xl">Get an invite when it opens</p>
              <p className="mb-6 mt-2 text-mute">We’ll email you once — no newsletters unless you ask for them.</p>
              <WaitlistForm list="community" cta="Notify me" />
            </div>
          )}
          <div className="border-t hairline pt-8">
            <p className="display text-2xl">Grove+ on YouTube</p>
            <p className="mt-2 text-mute">Free tutorials, behind-the-scenes and conversations.</p>
            <ButtonLink href={SITE.social.youtube} target="_blank" rel="noopener noreferrer" variant="outline" className="mt-6">Watch on YouTube</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  )
}
