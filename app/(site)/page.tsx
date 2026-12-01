import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Briefcase, Camera, Clapperboard, Code, GraduationCap, Music, PenTool, Quote, Sparkles, Sprout, TrendingUp, type LucideIcon } from 'lucide-react'
import { CATEGORIES, listCategoriesWithCounts, listFeaturedReviews, listPublishedCourses, type CatalogQuery, type CourseCard } from '@/lib/services/courses'
import { env } from '@/lib/env'
import { SITE } from '@/lib/site'
import { LEARNER_FAQ } from '@/lib/faq'
import { CourseGrid } from '@/components/course/course-card'
import { Hero } from '@/components/home/hero'
import { JourneyStory } from '@/components/home/journey'
import { CATEGORY_PHOTO, MOSAIC, photo } from '@/lib/imagery'
import { ShareRing, StackedSteps } from '@/components/home/steps'
import { Aurora, Marquee, Sparkle } from '@/components/motion/decor'
import { KineticText, Magnetic, Reveal, Stagger } from '@/components/motion/primitives'
import { Stars } from '@/components/ui/misc'

export const revalidate = 300

const CATEGORY_ICONS: Record<(typeof CATEGORIES)[number], { icon: LucideIcon; tone: string }> = {
  Development: { icon: Code, tone: 'bg-grove-400 text-ink' },
  Design: { icon: PenTool, tone: 'bg-violet-400 text-ink' },
  'Video & Film': { icon: Clapperboard, tone: 'bg-flame-400 text-white' },
  'Content Creation': { icon: Sparkles, tone: 'bg-sun-400 text-ink' },
  'Music & Audio': { icon: Music, tone: 'bg-sky-400 text-ink' },
  Photography: { icon: Camera, tone: 'bg-ember-400 text-ink' },
  Marketing: { icon: TrendingUp, tone: 'bg-grove-300 text-ink' },
  Business: { icon: Briefcase, tone: 'bg-sun-300 text-ink' },
  'Personal Development': { icon: Sprout, tone: 'bg-violet-500 text-white' },
  'Teaching & Academics': { icon: GraduationCap, tone: 'bg-grove-100 text-ink' },
}

const SKILL_RIBBON = ['Web development', 'UI design', 'Video editing', 'Digital marketing', 'Photography', 'Music production', 'Branding', 'Content strategy', 'Motion graphics', 'Freelancing']

const SHELVES: { title: string; eyebrow: string; query: CatalogQuery; href: string }[] = [
  { eyebrow: 'Most popular', title: 'What learners are *taking right now.*', query: { sort: 'popular' }, href: '/courses?sort=popular' },
  { eyebrow: 'Top rated', title: 'Courses learners *rate highest.*', query: { sort: 'rating' }, href: '/courses?sort=rating' },
  { eyebrow: 'New & noteworthy', title: 'Fresh from *our instructors.*', query: { sort: 'newest' }, href: '/courses?sort=newest' },
  { eyebrow: 'Free to start', title: 'Start learning *for free.*', query: { price: 'free', sort: 'popular' }, href: '/courses?price=free' },
]

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    console.error(`Homepage: ${label} unavailable`, error)
    return fallback
  }
}

export default async function HomePage() {
  const [shelves, categoryCounts, reviews] = await Promise.all([
    Promise.all(SHELVES.map((s) => safe<CourseCard[]>(s.eyebrow, () => listPublishedCourses(s.query, 6), []))),
    safe('categories', () => listCategoriesWithCounts(), []),
    safe('reviews', () => listFeaturedReviews(6), []),
  ])
  const counts = new Map(categoryCounts.map((c) => [c.category, c.count]))
  const totalCourses = categoryCounts.reduce((n, c) => n + c.count, 0)
  const tutorShare = 100 - env.platformFeeBps / 100

  // Show each course on at most one shelf so the page doesn't repeat itself.
  const seen = new Set<string>()
  const filledShelves = SHELVES.map((shelf, i) => {
    const unique = shelves[i].filter((c) => !seen.has(c.id))
    unique.forEach((c) => seen.add(c.id))
    return { ...shelf, courses: unique.slice(0, 3) }
  }).filter((s) => s.courses.length > 0)

  return (
    <>
      <script
        type="application/ld+json"
        // Static, server-generated JSON — no user input.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: SITE.name,
            url: SITE.url,
            description: SITE.description,
            potentialAction: { '@type': 'SearchAction', target: `${SITE.url}/courses?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
          }),
        }}
      />

      <Hero />

      {/* Skill ribbon */}
      <section aria-label="Skills you can learn" className="relative z-10 -mt-6 overflow-hidden py-10">
        <div className="-rotate-[2deg] scale-105 bg-grove-400 py-4 text-ink shadow-[0_20px_60px_-20px_rgba(60,196,137,0.7)]">
          <Marquee duration={38}>
            {SKILL_RIBBON.map((s) => (
              <span key={s} className="display flex items-center gap-6 px-6 text-3xl sm:text-5xl">
                {s}
                <Sparkle className="size-6 sm:size-8" />
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* Story */}
      <section className="relative pt-16 md:pt-24">
        <div className="container-page">
          <p className="eyebrow text-grove-300">How it works</p>
          <h2 className="display mt-5 max-w-4xl text-display-lg">
            <KineticText text="Every skill has a story. *Here’s yours.*" onView />
          </h2>
        </div>
      </section>
      <JourneyStory />

      {/* Categories */}
      <section id="categories" className="relative scroll-mt-20 py-16 md:py-24">
        <div className="container-page">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-grove-300">Browse by category</p>
              <h2 className="display mt-5 max-w-3xl text-display-lg">
                <KineticText text="Find your *next skill.*" onView />
              </h2>
            </div>
            <Link href="/courses" className="group inline-flex items-center gap-2 font-semibold text-grove-300">
              {totalCourses > 0 ? `All ${totalCourses} courses` : 'All courses'} <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <Stagger as="ul" className="mt-12 grid auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] lg:grid-cols-4" itemClassName="[&:nth-child(1)]:col-span-2 [&:nth-child(1)]:row-span-2 [&:nth-child(6)]:col-span-2 lg:[&:nth-child(6)]:row-span-2" gap={0.05}>
            {CATEGORIES.map((c, i) => {
              const { icon: Icon, tone } = CATEGORY_ICONS[c]
              const n = counts.get(c) ?? 0
              return (
                <Link
                  key={c}
                  href={`/courses?category=${encodeURIComponent(c)}`}
                  className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-4 ring-1 ring-white/10 transition-shadow duration-500 hover:shadow-[0_30px_80px_-30px_rgba(60,196,137,0.45)] sm:p-5"
                >
                  <Image src={photo(CATEGORY_PHOTO[c], i === 0 ? 1200 : 700)} alt="" fill sizes={i === 0 ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'} className="-z-10 object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-110" />
                  <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/35 to-black/10 transition-opacity duration-500 group-hover:opacity-80" />
                  <span className={`flex size-11 items-center justify-center rounded-2xl shadow-lg transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110 ${tone}`}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex items-end justify-between gap-3">
                    <span>
                      <span className={`display block leading-tight text-white ${i === 0 ? 'text-3xl sm:text-5xl' : 'text-lg sm:text-xl'}`}>{c}</span>
                      <span className="mt-1 block text-sm text-white/70">{n > 0 ? `${n} course${n === 1 ? '' : 's'}` : 'Coming soon'}</span>
                    </span>
                    <span aria-hidden className="flex size-9 shrink-0 translate-y-2 items-center justify-center rounded-full bg-white text-ink opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <ArrowRight className="size-4 -rotate-45" />
                    </span>
                  </span>
                </Link>
              )
            })}
          </Stagger>
        </div>
      </section>

      {/* Course shelves */}
      {filledShelves.length > 0 ? (
        filledShelves.map((shelf, i) => (
          <section key={shelf.eyebrow} className={`relative overflow-hidden py-16 md:py-20 ${i % 2 === 0 ? '' : 'bg-coal'}`}>
            {i === 0 && <div aria-hidden className="absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(ellipse_at_top,rgba(60,196,137,0.16),transparent_60%)]" />}
            <div className="container-page relative">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="eyebrow text-grove-300">{shelf.eyebrow}</p>
                  <h2 className="display mt-4 max-w-3xl text-display-md">
                    <KineticText text={shelf.title} onView />
                  </h2>
                </div>
                <Link href={shelf.href} className="group inline-flex items-center gap-2 font-semibold text-paper/80 hover:text-paper">
                  See all <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
              <CourseGrid courses={shelf.courses} className="mt-10" />
            </div>
          </section>
        ))
      ) : (
        <section className="py-16 md:py-20">
          <div className="container-page">
            <Reveal>
              <div className="border-glow relative overflow-hidden rounded-[2rem] bg-coal-2 p-8 md:p-14">
                <Aurora palette="grove" intensity={0.6} />
                <div className="relative grid gap-8 md:grid-cols-12 md:items-center">
                  <p className="display text-3xl leading-tight md:col-span-8 md:text-4xl">New courses are being reviewed and will be live soon. Create a free account to get notified.</p>
                  <div className="md:col-span-4 md:text-right">
                    <Link href="/signup" className="inline-flex h-14 items-center gap-2 rounded-full bg-grove-400 px-8 font-semibold text-ink">
                      Join free <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* Why learn here */}
      <section className="relative pb-24 pt-24 md:pt-32">
        <div className="container-page">
          <p className="eyebrow text-sun-400">Why learn with us</p>
          <h2 className="display mt-5 max-w-4xl text-display-lg">
            <KineticText text="Everything you need to *actually finish.*" onView />
          </h2>
          <StackedSteps />
        </div>
      </section>

      {/* Learner reviews */}
      {reviews.length > 0 && (
        <section className="relative overflow-hidden bg-sun-400 py-24 text-ink md:py-32">
          <div aria-hidden className="absolute -right-40 -top-20 size-[480px] animate-blob rounded-full bg-ember-400/50 blur-3xl" />
          <div className="container-page relative">
            <p className="eyebrow">From our learners</p>
            <h2 className="display mt-5 max-w-3xl text-display-lg">
              <KineticText text="Real reviews from *real learners.*" onView />
            </h2>
            <Stagger as="ul" className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3" gap={0.08}>
              {reviews.map((r) => (
                <figure key={r.id} className="flex h-full flex-col rounded-3xl bg-ink p-7 text-paper">
                  <Quote aria-hidden className="size-7 text-sun-400" />
                  <blockquote className="mt-4 line-clamp-6 flex-1 leading-relaxed text-paper/85">{r.comment}</blockquote>
                  <figcaption className="mt-6 border-t hairline pt-5">
                    <Stars rating={r.rating} />
                    <p className="mt-2 font-semibold">{r.learnerName || 'Verified learner'}</p>
                    <Link href={`/courses/${r.courseSlug}`} className="text-sm text-mute underline-offset-4 hover:text-paper hover:underline">
                      {r.courseTitle}
                    </Link>
                  </figcaption>
                </figure>
              ))}
            </Stagger>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="relative py-24 md:py-32">
        <div className="container-page grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="eyebrow text-grove-300">Questions</p>
            <h2 className="display mt-5 text-display-lg">
              <KineticText text="Before you *enrol.*" onView />
            </h2>
            <p className="mt-6 max-w-sm text-lg text-paper/70">
              Something else? <Link href="/contact" className="text-paper underline underline-offset-4">Visit help &amp; support</Link>.
            </p>
          </div>
          <div className="divide-y divide-white/10 border-y hairline md:col-span-7">
            {LEARNER_FAQ.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold">
                  {q}
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-paper/70">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Teach — compact */}
      <section className="relative isolate overflow-hidden py-20 md:py-28">
        <Image src={photo('workshop', 1800)} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(10,11,10,0.95)_35%,rgba(10,11,10,0.55)_70%,rgba(8,58,39,0.6))]" />
        <div className="container-page relative grid gap-10 md:grid-cols-12 md:items-center">
          <div className="md:col-span-8">
            <p className="eyebrow text-grove-300">Become an instructor</p>
            <h2 className="display mt-4 text-display-md">Teach what you know. Keep {tutorShare}% of every sale.</h2>
            <p className="mt-4 max-w-xl text-paper/70">Build your course in the instructor studio, get it reviewed for quality, and get paid in naira to your bank.</p>
            <Link href="/teach" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-paper px-6 font-semibold text-ink">
              Start teaching <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="hidden md:col-span-4 md:block">
            <div className="mx-auto max-w-[220px]">
              <ShareRing share={tutorShare} />
            </div>
          </div>
        </div>
      </section>

      {/* Close */}
      <section className="grain relative isolate overflow-hidden py-28 text-center md:py-40">
        <div aria-hidden className="absolute inset-0 -z-20 flex -rotate-6 scale-125 flex-col justify-center gap-4 opacity-45">
          {[0, 1, 2].map((row) => (
            <Marquee key={row} duration={50 + row * 12} reverse={row % 2 === 1}>
              {[...MOSAIC.slice(row * 4), ...MOSAIC.slice(0, row * 4)].map((key, i) => (
                <span key={`${key}-${i}`} className="relative mx-2 block h-40 w-60 shrink-0 overflow-hidden rounded-2xl sm:h-48 sm:w-72">
                  <Image src={photo(key, 480, 320)} alt="" fill sizes="288px" className="object-cover" />
                </span>
              ))}
            </Marquee>
          ))}
        </div>
        <Aurora palette="full" intensity={0.8} className="-z-10" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,rgba(10,11,10,0.55),var(--color-ink)_78%)]" />
        <div className="container-page relative z-10">
          <Sparkle className="mx-auto size-10 animate-spin-slow text-sun-300" />
          <h2 className="display mx-auto mt-8 max-w-5xl text-[clamp(3rem,9vw,8rem)] leading-[0.9] tracking-[-0.045em]">
            <KineticText text="Start with *one course.*" onView stagger={0.1} />
          </h2>
          <Reveal delay={0.3}>
            <p className="mx-auto mt-8 max-w-lg text-lg text-paper/75 md:text-xl">Create a free account, preview any course, and pay only when you’re ready.</p>
          </Reveal>
          <Reveal delay={0.45}>
            <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Magnetic>
                <Link href="/courses" className="border-glow group relative inline-flex h-16 items-center gap-3 overflow-hidden rounded-full bg-paper px-10 text-lg font-semibold text-ink shadow-[0_20px_60px_-10px_rgba(255,190,46,0.6)]">
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-grove-300/60 to-transparent" />
                  <span className="relative">Browse courses</span>
                </Link>
              </Magnetic>
              <Magnetic>
                <Link href="/signup" className="glass inline-flex h-16 items-center rounded-full px-10 text-lg font-semibold hover:bg-white/15">
                  Join free
                </Link>
              </Magnetic>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
