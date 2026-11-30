import type { Metadata } from 'next'
import Image from 'next/image'
import { TEAM } from '@/lib/team'
import { SITE } from '@/lib/site'
import { ButtonLink } from '@/components/ui/button'
import { SectionHeader } from '@/components/ui/misc'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = {
  title: 'About',
  description: 'Grove Connect started as a YouTube channel in Oko Erin, Kwara State. Today it’s a learning community for Africa’s creators and builders.',
  alternates: { canonical: '/about' },
}

export default function AboutPage() {
  return (
    <>
      <section className="relative isolate container-page pb-20 pt-14 md:pt-24">
        <PageGlow palette="warm" />
        <p className="eyebrow text-grove-300">About Grove Connect</p>
        <h1 className="display mt-8 max-w-[16ch] text-display-xl"><KineticText text="Started with nothing but *cameras.*" delay={0.1} /></h1>
        <div className="mt-12 grid gap-10 md:grid-cols-12">
          <p className="text-lg leading-relaxed text-paper/80 md:col-span-6 md:col-start-7">
            Before it was a learning platform, Grove Connect was a YouTube channel: a group of friends in Oko Erin turning on cameras to record podcasts, share adventures, host
            heated debates and play games. Along the way we taught ourselves to shoot, edit, design, code and build an audience — and realised how many people around us wanted
            to do the same, with nowhere practical to learn.
          </p>
        </div>
      </section>

      <section className="surface-paper">
        <div className="container-page grid gap-16 py-20 md:grid-cols-2 md:py-28">
          <div>
            <p className="eyebrow text-mute-ink">Vision</p>
            <p className="display mt-6 text-3xl leading-tight md:text-4xl">Talent is everywhere. Access to the craft should be too.</p>
            <p className="mt-6 leading-relaxed text-mute-ink">The creator and technology economy is fragmented: the people with talent and the tools, teachers and opportunities to grow it rarely meet. Grove brings them together in one place.</p>
          </div>
          <div>
            <p className="eyebrow text-mute-ink">Mission</p>
            <p className="display mt-6 text-3xl leading-tight md:text-4xl">Make practical digital education affordable, local and community-led.</p>
            <p className="mt-6 leading-relaxed text-mute-ink">We build the infrastructure — courses, payments in naira, offline viewing, fair tutor earnings — so the next generation of African creators can learn, make work and teach others.</p>
          </div>
        </div>
      </section>

      <section className="container-page py-20 md:py-28">
        <SectionHeader index="01" eyebrow="The team" title="The people building Grove." intro="A small founding team of creators, engineers and community organisers." />
        <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {TEAM.map((p) => (
            <li key={p.name}>
              <div className="relative aspect-[4/5] overflow-hidden bg-coal-2">
                <Image src={p.image} alt={p.name} fill sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" className="object-cover" />
              </div>
              <p className="display mt-4 text-lg leading-tight">{p.name}</p>
              <p className="text-sm text-mute">{p.role}</p>
              {'linkedin' in p && p.linkedin && <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs underline underline-offset-4">LinkedIn</a>}
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t hairline bg-coal">
        <div className="container-page grid gap-10 py-20 md:grid-cols-12 md:py-28">
          <div className="md:col-span-7">
            <p className="eyebrow text-grove-300">Home</p>
            <h2 className="display mt-6 text-display-md">Rooted in Oko Erin. Built for everywhere.</h2>
            <p className="mt-6 max-w-xl leading-relaxed text-mute">Our base is in {SITE.location}. Grove is proof that world-class work can come from anywhere — and that the people who learn here will teach the next ones.</p>
          </div>
          <div className="flex flex-col gap-3 md:col-span-5 md:items-end md:justify-end">
            <ButtonLink href="/courses">Explore the Academy</ButtonLink>
            <ButtonLink href="/contact" variant="outline">Get in touch</ButtonLink>
          </div>
        </div>
      </section>
    </>
  )
}
