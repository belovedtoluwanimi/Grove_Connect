import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BookOpen, Mic2, Sparkles, Users, Youtube, type LucideIcon } from 'lucide-react'
import { listPublishedCourses, type CourseCard } from '@/lib/services/courses'
import { env } from '@/lib/env'
import { SITE } from '@/lib/site'
import { TEAM } from '@/lib/team'
import { CourseGrid } from '@/components/course/course-card'
import { Hero } from '@/components/home/hero'
import { PhotoFan, ScrollStory } from '@/components/home/story'
import { ShareRing, StackedSteps } from '@/components/home/steps'
import { Intro } from '@/components/motion/intro'
import { Aurora, Marquee, Sparkle } from '@/components/motion/decor'
import { KineticText, Magnetic, Parallax, Reveal, Stagger, TiltCard } from '@/components/motion/primitives'

export const revalidate = 300

const PROMO_ID = 'v1768489223/New_week_new_grind_Mondays_are_not_just_the_start_of_the_week_they_re_the_start_of_new_oppor_cw27pr'
const PROMO_LOOP = `https://res.cloudinary.com/dxozkyy38/video/upload/so_2,eo_12,ac_none,q_auto,w_900,vc_auto/${PROMO_ID}.mp4`
const PROMO_POSTER = `https://res.cloudinary.com/dxozkyy38/video/upload/so_6,q_auto,w_900/${PROMO_ID}.jpg`

type Branch = { name: string; line: string; body: string; href: string; cta: string; icon: LucideIcon; external?: boolean; tone: { glow: string; accent: string; chip: string; bg: string } }

const BRANCHES: Branch[] = [
  {
    name: 'Grove Academy',
    line: 'Practical courses',
    body: 'Video, design, code, content and the business of creating — structured courses from working creators, every one reviewed by our team before it goes live.',
    href: '/courses',
    cta: 'Browse courses',
    icon: BookOpen,
    tone: { glow: 'rgba(60,196,137,0.35)', accent: 'text-grove-300', chip: 'bg-grove-400 text-ink', bg: 'from-grove-500/25' },
  },
  {
    name: 'Grove+',
    line: 'Free lessons on YouTube',
    body: 'Where Grove began. Tutorials, behind-the-scenes and conversations, free for anyone with a connection.',
    href: SITE.social.youtube,
    cta: 'Watch on YouTube',
    icon: Youtube,
    external: true,
    tone: { glow: 'rgba(255,77,141,0.35)', accent: 'text-flame-400', chip: 'bg-flame-500 text-white', bg: 'from-flame-500/25' },
  },
  {
    name: 'Teach on Grove',
    line: 'Earn from what you know',
    body: 'Build a course in the tutor studio, get feedback from our reviewers, and earn on every sale — paid out in naira to your bank.',
    href: '/teach',
    cta: 'Start teaching',
    icon: Mic2,
    tone: { glow: 'rgba(255,190,46,0.35)', accent: 'text-sun-400', chip: 'bg-sun-400 text-ink', bg: 'from-sun-400/25' },
  },
  {
    name: 'Community',
    line: 'Grow with peers',
    body: 'A place to share work, find collaborators and get honest feedback — plus mentorship from people a few steps ahead of you.',
    href: '/community',
    cta: 'Join the community',
    icon: Users,
    tone: { glow: 'rgba(155,123,255,0.38)', accent: 'text-violet-400', chip: 'bg-violet-400 text-ink', bg: 'from-violet-500/25' },
  },
]

const RHYTHM = ['Learn', 'Create', 'Teach', 'Earn', 'Repeat']
const SKILL_RIBBON = ['Video editing', 'UI design', 'Web development', 'Motion graphics', 'Photography', 'Podcasting', 'Branding', 'Content strategy', 'Filmmaking', 'Music production']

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
      <Intro />

      <Hero tutorShare={tutorShare} />

      {/* Crossing skill ribbons */}
      <section aria-label="Skills you can learn on Grove" className="relative z-10 -mt-6 overflow-hidden py-14">
        <div className="-rotate-[3deg] scale-105 bg-grove-400 py-4 text-ink shadow-[0_20px_60px_-20px_rgba(60,196,137,0.7)]">
          <Marquee duration={38}>
            {SKILL_RIBBON.map((s) => (
              <span key={s} className="display flex items-center gap-6 px-6 text-3xl sm:text-5xl">
                {s}
                <Sparkle className="size-6 sm:size-8" />
              </span>
            ))}
          </Marquee>
        </div>
        <div className="-mt-4 rotate-[2deg] scale-105 bg-sun-400 py-3 text-ink">
          <Marquee duration={26} reverse>
            {[...RHYTHM, ...RHYTHM].map((w, i) => (
              <span key={i} className="eyebrow flex items-center gap-6 px-6 text-base font-semibold sm:text-lg">
                {w}
                <span className="size-2 rounded-full bg-ink" />
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* Ecosystem bento */}
      <section id="ecosystem" className="relative py-20 md:py-28">
        <Aurora palette="full" intensity={0.35} />
        <div className="container-page relative">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <h2 className="display text-display-lg md:col-span-8">
              <KineticText text="One grove. *Four ways* to grow." onView />
            </h2>
            <Reveal className="md:col-span-4" delay={0.2}>
              <p className="text-lg leading-relaxed text-paper/70">Learn a skill, watch for free, teach what you know, or find your people. Start wherever you are.</p>
            </Reveal>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-6">
            {BRANCHES.map((b, i) => (
              <BranchCard key={b.name} branch={b} feature={i === 0 || i === 3} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* Story — warm yellow, like the walls in our first videos */}
      <section className="relative overflow-hidden bg-sun-400 text-ink">
        <div aria-hidden className="absolute -left-40 top-20 size-[520px] animate-blob rounded-full bg-ember-400/50 blur-3xl" />
        <div aria-hidden className="absolute -right-40 bottom-0 size-[480px] animate-blob rounded-full bg-grove-400/40 blur-3xl [animation-delay:-8s]" />
        <div className="container-page relative grid gap-16 py-24 md:grid-cols-12 md:items-center md:py-36">
          <div className="md:col-span-7">
            <p className="eyebrow inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-sun-300">
              <Sparkles className="size-3.5" aria-hidden /> Why Grove exists
            </p>
            <div className="mt-8">
              <ScrollStory />
            </div>
          </div>
          <div className="md:col-span-5">
            <PhotoFan people={TEAM} />
          </div>
        </div>
        <div className="border-t border-ink/15">
          <Stagger className="container-page grid gap-px sm:grid-cols-3" gap={0.1}>
            {[
              ['Who it’s for', 'Young creators, designers, developers and anyone building a career in the digital economy.'],
              ['What you get', 'Practical skills from people who do the work — not theory you can’t use.'],
              ['Built for here', 'Prices in naira, local payments, and lessons you can save for when data is scarce.'],
            ].map(([t, d]) => (
              <div key={t} className="py-10 sm:pr-8">
                <p className="eyebrow text-ink/60">{t}</p>
                <p className="display mt-3 text-2xl leading-snug">{d}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Courses */}
      <section className="relative overflow-hidden py-24 md:py-32">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[600px] bg-[radial-gradient(ellipse_at_top,rgba(60,196,137,0.18),transparent_60%)]" />
        <div className="container-page relative">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-grove-300">Grove Academy</p>
              <h2 className="display mt-5 max-w-3xl text-display-lg">
                <KineticText text="Learn from people who *do the work.*" onView />
              </h2>
            </div>
            <Reveal delay={0.2}>
              <p className="max-w-sm text-lg text-paper/70">Every course is reviewed by Grove before it’s published. Preview lessons free, then learn at your own pace.</p>
            </Reveal>
          </div>
          {courses.length > 0 ? (
            <>
              <CourseGrid courses={courses} className="mt-14" />
              <div className="mt-14 flex justify-center">
                <Magnetic>
                  <Link href="/courses" className="glass group inline-flex h-13 items-center gap-3 rounded-full px-7 font-semibold transition-colors hover:bg-white/15">
                    See all courses <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Magnetic>
              </div>
            </>
          ) : (
            <Reveal className="mt-14">
              <div className="border-glow relative overflow-hidden rounded-[2rem] bg-coal-2 p-8 md:p-14">
                <Aurora palette="grove" intensity={0.6} />
                <div className="relative grid gap-8 md:grid-cols-12 md:items-center">
                  <p className="display text-3xl leading-tight md:col-span-8 md:text-4xl">Our first courses are in review. Got something to teach? Be one of the first tutors on Grove.</p>
                  <div className="md:col-span-4 md:text-right">
                    <Magnetic>
                      <Link href="/teach" className="inline-flex h-14 items-center gap-2 rounded-full bg-grove-400 px-8 font-semibold text-ink">
                        Teach on Grove <ArrowRight aria-hidden className="size-4" />
                      </Link>
                    </Magnetic>
                  </div>
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* How it works — stacking cards */}
      <section className="relative bg-coal pb-24 pt-24 md:pt-32">
        <div className="container-page">
          <p className="eyebrow text-sun-400">How learning on Grove works</p>
          <h2 className="display mt-5 max-w-4xl text-display-lg">
            <KineticText text="Built around how people *actually learn* here." onView />
          </h2>
          <StackedSteps />
        </div>
      </section>

      {/* Teach */}
      <section className="relative overflow-hidden py-24 md:py-36">
        <Aurora palette="grove" intensity={0.7} />
        <div className="container-page relative grid gap-16 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <p className="eyebrow text-grove-300">Teach on Grove</p>
            <h2 className="display mt-6 text-display-lg">
              <KineticText text="Know something *worth teaching?*" onView />
            </h2>
            <Reveal delay={0.15}>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-paper/80 md:text-xl">
                Plan, record and publish your course in the Grove tutor studio. Our reviewers help you get it right, and you keep {tutorShare}% of every sale — paid in naira, to any
                Nigerian bank.
              </p>
            </Reveal>
            <Reveal delay={0.25}>
              <ul className="mt-10 flex flex-wrap gap-3">
                {['Tutor studio', 'Human review', 'Naira payouts', 'Your audience'].map((t, i) => (
                  <li key={t} className={`rounded-full px-4 py-2 text-sm font-semibold ${['bg-grove-400 text-ink', 'bg-sun-400 text-ink', 'bg-flame-400 text-white', 'bg-violet-400 text-ink'][i]}`}>
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.35}>
              <div className="mt-10">
                <Magnetic>
                  <Link href="/teach" className="border-glow group inline-flex h-14 items-center gap-3 rounded-full bg-paper px-8 font-semibold text-ink">
                    How teaching works
                    <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Magnetic>
              </div>
            </Reveal>
          </div>
          <div className="relative md:col-span-5">
            <Parallax offset={40}>
              <ShareRing share={tutorShare} />
            </Parallax>
            <span aria-hidden className="display absolute -left-2 top-4 animate-float text-6xl text-sun-400 [--float-rotate:-12deg]">₦</span>
            <span aria-hidden className="display absolute bottom-6 right-0 animate-float text-5xl text-grove-300 [--float-rotate:10deg] [animation-delay:-3s]">₦</span>
            <span aria-hidden className="display absolute right-10 top-0 animate-float text-3xl text-flame-400 [--float-rotate:6deg] [animation-delay:-1.5s]">₦</span>
          </div>
        </div>
      </section>

      {/* Grove+ — the channel where it began */}
      <section className="relative py-10 md:py-16">
        <div className="container-page">
          <Reveal>
            <a href={SITE.social.youtube} target="_blank" rel="noopener noreferrer" className="group relative block overflow-hidden rounded-[2rem] bg-black">
              <video src={PROMO_LOOP} poster={PROMO_POSTER} autoPlay muted loop playsInline preload="none" className="aspect-[16/10] w-full object-cover opacity-70 transition duration-700 group-hover:scale-105 group-hover:opacity-90 sm:aspect-[21/9]" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
              <div aria-hidden className="absolute inset-0 bg-[linear-gradient(120deg,rgba(240,36,107,0.45),transparent_55%)] mix-blend-screen" />
              <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-12">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <span className="flex size-7 items-center justify-center rounded-full bg-flame-500"><Youtube className="size-4" aria-hidden /></span> Grove+ on YouTube
                </span>
                <p className="display mt-4 max-w-2xl text-3xl leading-tight text-white sm:text-6xl">Where it all started. Free lessons, every week.</p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white">
                  Watch now <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden />
                </span>
              </div>
              <span aria-hidden className="absolute right-6 top-6 flex size-20 items-center justify-center rounded-full bg-white/90 text-flame-500 shadow-2xl transition-transform duration-500 group-hover:scale-110 sm:right-12 sm:top-12 sm:size-28">
                <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-white/70" />
                <svg viewBox="0 0 24 24" className="relative ml-1 size-8 fill-current sm:size-10"><path d="M8 5v14l11-7z" /></svg>
              </span>
            </a>
          </Reveal>
        </div>
      </section>

      {/* People */}
      <section className="relative overflow-hidden py-24 md:py-32">
        <div className="container-page">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <h2 className="display max-w-3xl text-display-lg">
              <KineticText text="Made in Kwara, by *people who create.*" onView />
            </h2>
            <Reveal delay={0.2}>
              <Link href="/about" className="group inline-flex items-center gap-2 text-lg font-semibold text-grove-300">
                Read our story <ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </div>
        </div>
        <div aria-hidden className="display pointer-events-none mt-10 select-none whitespace-nowrap text-center text-[12.5vw] leading-none tracking-[-0.04em] text-outline">GROVE CONNECT</div>
        <Marquee duration={45} className="-mt-[5vw]">
          {TEAM.map((p, i) => (
            <figure key={p.name} className="group mx-3 w-56 shrink-0 sm:w-64">
              <div className={`relative aspect-[3/4] overflow-hidden rounded-3xl ring-4 ring-transparent transition-all duration-500 group-hover:-translate-y-3 group-hover:rotate-[-2deg] ${['group-hover:ring-grove-400', 'group-hover:ring-sun-400', 'group-hover:ring-flame-400', 'group-hover:ring-violet-400', 'group-hover:ring-sky-400'][i % 5]}`}>
                <Image src={p.image} alt={p.name} fill sizes="256px" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <figcaption className="absolute inset-x-4 bottom-4">
                  <p className="font-semibold leading-tight text-white">{p.name}</p>
                  <p className="text-sm text-white/70">{p.role}</p>
                </figcaption>
              </div>
            </figure>
          ))}
        </Marquee>
      </section>

      {/* Close */}
      <section className="grain relative isolate overflow-hidden py-32 text-center md:py-44">
        <Aurora palette="full" intensity={1.2} className="-z-10" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,transparent,var(--color-ink)_75%)]" />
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
                <Link href="/signup" className="border-glow group relative inline-flex h-16 items-center gap-3 overflow-hidden rounded-full bg-paper px-10 text-lg font-semibold text-ink shadow-[0_20px_60px_-10px_rgba(255,190,46,0.6)]">
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-grove-300/60 to-transparent" />
                  <span className="relative">Join Grove — it’s free</span>
                </Link>
              </Magnetic>
              <Magnetic>
                <Link href="/courses" className="glass inline-flex h-16 items-center rounded-full px-10 text-lg font-semibold hover:bg-white/15">
                  Browse the Academy
                </Link>
              </Magnetic>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}

function BranchCard({ branch, feature, index }: { branch: Branch; feature: boolean; index: number }) {
  const Icon = branch.icon
  const inner = (
    <>
      <div aria-hidden className={`absolute inset-0 bg-gradient-to-br ${branch.tone.bg} via-transparent to-transparent opacity-60 transition-opacity duration-500 group-hover:opacity-100`} />
      {index === 1 && (
        <video src={PROMO_LOOP} poster={PROMO_POSTER} autoPlay muted loop playsInline preload="none" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-35" />
      )}
      <div className="relative z-10 flex h-full flex-col">
        <div className="flex items-start justify-between">
          <span className={`flex size-14 items-center justify-center rounded-2xl shadow-lg transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110 ${branch.tone.chip}`}>
            <Icon aria-hidden className="size-7" />
          </span>
          <span className="flex size-11 items-center justify-center rounded-full border border-white/15 transition-all duration-300 group-hover:rotate-45 group-hover:border-transparent group-hover:bg-white group-hover:text-ink">
            <ArrowUpRight aria-hidden className="size-5" />
          </span>
        </div>
        <div className="mt-auto pt-16">
          <p className={`eyebrow ${branch.tone.accent}`}>{branch.line}</p>
          <h3 className={`display mt-3 ${feature ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'}`}>{branch.name}</h3>
          <p className="mt-4 max-w-md leading-relaxed text-paper/70">{branch.body}</p>
          <p className="mt-6 text-sm font-semibold">{branch.cta} →</p>
        </div>
      </div>
    </>
  )
  const cls = 'group relative block h-full min-h-[340px] overflow-hidden rounded-[2rem] border border-white/10 bg-coal-2/80 p-7 backdrop-blur sm:p-9'
  return (
    <Reveal className={feature ? 'md:col-span-4' : 'md:col-span-2'} delay={index * 0.1}>
      <TiltCard glow={branch.tone.glow} className="h-full rounded-[2rem]">
        {branch.external ? (
          <a href={branch.href} target="_blank" rel="noopener noreferrer" className={cls}>
            {inner}
          </a>
        ) : (
          <Link href={branch.href} className={cls}>
            {inner}
          </Link>
        )}
      </TiltCard>
    </Reveal>
  )
}
