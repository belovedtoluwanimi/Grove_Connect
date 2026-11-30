import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { listPublishedCourses, type CourseCard } from '@/lib/services/courses'
import { env } from '@/lib/env'
import { SITE } from '@/lib/site'
import { TEAM } from '@/lib/team'
import { ButtonLink } from '@/components/ui/button'
import { SectionHeader } from '@/components/ui/misc'
import { CourseGrid } from '@/components/course/course-card'

export const revalidate = 300

const BRANCHES = [
  {
    index: '01',
    name: 'Grove Academy',
    line: 'Practical courses',
    body: 'Video, design, code, content and the business of creating — structured courses from working creators, every one reviewed by our team before it goes live.',
    href: '/courses',
    cta: 'Browse courses',
  },
  {
    index: '02',
    name: 'Grove+',
    line: 'Free lessons on YouTube',
    body: 'Where Grove began. Tutorials, behind-the-scenes and conversations, free for anyone with a connection.',
    href: SITE.social.youtube,
    cta: 'Watch on YouTube',
    external: true,
  },
  {
    index: '03',
    name: 'Teach on Grove',
    line: 'Earn from what you know',
    body: 'Build a course in the tutor studio, get feedback from our reviewers, and earn on every sale — paid out in naira to your bank.',
    href: '/teach',
    cta: 'Start teaching',
  },
  {
    index: '04',
    name: 'Community',
    line: 'Grow with peers',
    body: 'A place to share work, find collaborators and get honest feedback — plus mentorship from people a few steps ahead of you.',
    href: '/community',
    cta: 'Join the community',
  },
] as const

async function featuredCourses(): Promise<CourseCard[]> {
  try {
    return await listPublishedCourses({ sort: 'popular' }, 6)
  } catch (error) {
    console.error('Homepage courses unavailable', error)
    return []
  }
}

export default async function HomePage() {
  const courses = await featuredCourses()
  const tutorShare = 100 - env.platformFeeBps / 100

  return (
    <>
      <script
        type="application/ld+json"
        // Static, server-generated JSON — no user input.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'EducationalOrganization',
            name: SITE.name,
            url: SITE.url,
            description: SITE.description,
            foundingDate: SITE.founded,
            address: { '@type': 'PostalAddress', addressLocality: 'Oko Erin', addressRegion: 'Kwara State', addressCountry: 'NG' },
            sameAs: Object.values(SITE.social),
          }),
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="container-page pb-16 pt-14 md:pb-24 md:pt-24">
          <p className="eyebrow animate-rise text-grove-300">Grove Connect · Kwara, Nigeria</p>
          <h1 className="display mt-8 max-w-[14ch] animate-rise text-display-xl [animation-delay:60ms]">
            Grow what <span className="text-grove-400">you make.</span>
          </h1>
          <div className="mt-10 grid gap-10 md:grid-cols-12 md:items-end">
            <p className="max-w-xl animate-rise text-lg leading-relaxed text-paper/80 [animation-delay:120ms] md:col-span-7 md:text-xl">
              Grove Connect is a creator and technology learning community. Take practical courses in video, design and code, learn free on Grove+, and teach what you know —
              paid in naira.
            </p>
            <div className="flex animate-rise flex-col gap-3 [animation-delay:180ms] sm:flex-row md:col-span-5 md:justify-end">
              <ButtonLink href="/courses" size="lg">
                Explore the Academy <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
              <ButtonLink href="/teach" variant="outline" size="lg">
                Teach on Grove
              </ButtonLink>
            </div>
          </div>
        </div>

        {/* Ecosystem index */}
        <div className="border-t hairline">
          <ol className="container-page grid sm:grid-cols-2 lg:grid-cols-4">
            {BRANCHES.map((b, i) => (
              <li key={b.name} className={`border-b hairline py-6 sm:py-8 lg:border-b-0 ${i % 2 === 0 ? 'sm:border-r sm:pr-6' : 'sm:pl-6'} ${i > 0 ? 'lg:border-l lg:pl-6' : ''} lg:border-r-0 lg:pr-6`}>
                {'external' in b ? (
                  <a href={b.href} target="_blank" rel="noopener noreferrer" className="group block">
                    <BranchSummary branch={b} />
                  </a>
                ) : (
                  <Link href={b.href} className="group block">
                    <BranchSummary branch={b} />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Story */}
      <section className="surface-paper">
        <div className="container-page py-20 md:py-28">
          <SectionHeader
            index="01"
            eyebrow="Why Grove exists"
            title={<>It started with a camera and a group of friends.</>}
            intro={
              <>
                <p>
                  Before Grove was a learning platform it was a YouTube channel — friends in Oko Erin recording podcasts, debates, adventures and games, and figuring out
                  the craft as they went.
                </p>
                <p className="mt-4">
                  What we learned is that talent is everywhere, but the skills, tools and people to learn from are not. Grove Connect is our answer: one place to learn the
                  craft, make real work, and pass it on.
                </p>
              </>
            }
          >
            <dl className="mt-12 grid gap-8 border-t hairline pt-8 sm:grid-cols-3">
              <div>
                <dt className="eyebrow text-mute-ink">Who it’s for</dt>
                <dd className="mt-2 leading-relaxed">Young creators, designers, developers and anyone building a career in the digital economy.</dd>
              </div>
              <div>
                <dt className="eyebrow text-mute-ink">What you get</dt>
                <dd className="mt-2 leading-relaxed">Practical skills from people who do the work — not theory you can’t use.</dd>
              </div>
              <div>
                <dt className="eyebrow text-mute-ink">Built for here</dt>
                <dd className="mt-2 leading-relaxed">Prices in naira, local payments, and lessons you can save for when data is scarce.</dd>
              </div>
            </dl>
          </SectionHeader>
        </div>
      </section>

      {/* Courses */}
      <section className="container-page py-20 md:py-28">
        <SectionHeader
          index="02"
          eyebrow="Grove Academy"
          title="Learn from people who do the work."
          intro="Every course is reviewed by Grove before it’s published. Preview lessons for free, then learn at your own pace."
        />
        {courses.length > 0 ? (
          <>
            <CourseGrid courses={courses} className="mt-14" />
            <div className="mt-14 flex justify-center">
              <ButtonLink href="/courses" variant="outline">
                See all courses <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
            </div>
          </>
        ) : (
          <div className="mt-14 grid gap-6 border hairline p-8 md:grid-cols-12 md:items-center md:p-12">
            <p className="display text-2xl md:col-span-8">Our first courses are in review. Got something to teach? Be one of the first tutors on Grove.</p>
            <div className="md:col-span-4 md:text-right">
              <ButtonLink href="/teach">Teach on Grove</ButtonLink>
            </div>
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="border-y hairline bg-coal">
        <div className="container-page py-20 md:py-28">
          <SectionHeader index="03" eyebrow="How learning on Grove works" title="Built around how people actually learn here." />
          <ol className="mt-14 grid gap-px bg-current/10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Preview first', 'Watch free preview lessons before you pay, so you know the tutor’s style suits you.'],
              ['Pay in naira', 'Checkout through Paystack with card, bank transfer or USSD. Access is unlocked the moment payment is confirmed.'],
              ['Learn offline', 'Save video lessons to your device and keep learning when your data runs out.'],
              ['Earn a certificate', 'Finish every lesson to get a certificate with a public link anyone can verify.'],
            ].map(([title, body], i) => (
              <li key={title} className="bg-coal p-6 md:p-8">
                <span className="eyebrow text-grove-300 tabular">0{i + 1}</span>
                <h3 className="display mt-6 text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-mute">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Teach */}
      <section className="container-page py-20 md:py-28">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="eyebrow text-grove-300">04 · Teach on Grove</p>
            <h2 className="display mt-6 text-display-lg">Know something worth teaching?</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-paper/80">
              Plan, record and publish your course in the Grove tutor studio. Our reviewers help you get it right, and you keep {tutorShare}% of every sale.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/teach" size="lg">
                How teaching works <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
            </div>
          </div>
          <dl className="grid content-end gap-8 md:col-span-5">
            <div className="border-t hairline pt-4">
              <dt className="eyebrow text-mute">Your share</dt>
              <dd className="display mt-2 text-5xl tabular">{tutorShare}%</dd>
            </div>
            <div className="border-t hairline pt-4">
              <dt className="eyebrow text-mute">Payouts</dt>
              <dd className="mt-2 text-lg">In naira, to any Nigerian bank account</dd>
            </div>
            <div className="border-t hairline pt-4">
              <dt className="eyebrow text-mute">Quality</dt>
              <dd className="mt-2 text-lg">Every course reviewed by a person before launch</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* People */}
      <section className="surface-paper">
        <div className="container-page py-20 md:py-28">
          <SectionHeader index="05" eyebrow="The people" title="Made in Kwara, by people who create." intro="Grove is run by a small team of creators, engineers and organisers based in Oko Erin." />
          <ul className="no-scrollbar -mx-4 mt-14 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
            {TEAM.map((p) => (
              <li key={p.name} className="w-40 shrink-0 snap-start sm:w-auto">
                <div className="relative aspect-[3/4] overflow-hidden bg-paper-2">
                  <Image src={p.image} alt={p.name} fill sizes="(min-width: 1024px) 160px, 160px" className="object-cover grayscale transition duration-500 hover:grayscale-0" />
                </div>
                <p className="mt-3 text-sm font-medium leading-tight">{p.name}</p>
                <p className="text-xs text-mute-ink">{p.role}</p>
              </li>
            ))}
          </ul>
          <Link href="/about" className="mt-10 inline-flex items-center gap-2 text-sm font-medium underline decoration-current/30 underline-offset-4 hover:decoration-current">
            Read our story <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </section>

      {/* Close */}
      <section className="container-page py-24 text-center md:py-32">
        <h2 className="display mx-auto max-w-3xl text-display-lg">Start with one course.</h2>
        <p className="mx-auto mt-6 max-w-lg text-lg text-mute">Create a free account, preview any course, and pay only when you’re ready.</p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/signup" size="lg">
            Join Grove — it’s free
          </ButtonLink>
          <ButtonLink href="/courses" variant="outline" size="lg">
            Browse the Academy
          </ButtonLink>
        </div>
      </section>
    </>
  )
}

function BranchSummary({ branch }: { branch: (typeof BRANCHES)[number] }) {
  return (
    <>
      <p className="eyebrow flex items-center justify-between text-mute">
        <span className="tabular">{branch.index}</span>
        <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-grove-300" />
      </p>
      <h2 className="display mt-6 text-2xl group-hover:text-grove-300">{branch.name}</h2>
      <p className="mt-1 text-sm text-paper/70">{branch.line}</p>
      <p className="mt-4 text-sm leading-relaxed text-mute">{branch.body}</p>
      <p className="mt-5 text-sm font-medium">{branch.cta}</p>
    </>
  )
}
