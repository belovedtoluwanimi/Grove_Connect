'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowRight, Award, BadgeCheck, CheckCircle2, MessageCircle, Play, Search, Sparkles } from 'lucide-react'
import { photo, type PhotoKey } from '@/lib/imagery'
import { useNoEntrance } from '@/components/motion/perf'
import { Reveal } from '@/components/motion/primitives'
import { cn } from '@/lib/cn'

type Chapter = { eyebrow: string; title: string; body: string; image: PhotoKey; accent: string; ring: string; chip: ReactNode }

const EASE = [0.16, 1, 0.3, 1] as const

const CHAPTERS: Chapter[] = [
  {
    eyebrow: 'Chapter one · Curious',
    title: 'It starts with one question.',
    body: 'What do you want to be able to do? Search a skill, browse a category, and watch free preview lessons until a course clicks.',
    image: 'studyGroup',
    accent: 'text-grove-300',
    ring: 'bg-grove-400',
    chip: <SearchChip />,
  },
  {
    eyebrow: 'Chapter two · Learning',
    title: 'Learn from people who do the work.',
    body: 'Short, structured lessons from working designers, developers, editors and marketers. Pause, rewind, save lessons for offline — learn at your pace.',
    image: 'codingTogether',
    accent: 'text-sun-400',
    ring: 'bg-sun-400',
    chip: <PlayerChip />,
  },
  {
    eyebrow: 'Chapter three · Practising',
    title: 'Practise on real projects.',
    body: 'Quizzes, hands-on assignments with instructor feedback, and a Q&A under every lesson so you never stay stuck for long.',
    image: 'editTimeline',
    accent: 'text-flame-400',
    ring: 'bg-flame-400',
    chip: <FeedbackChip />,
  },
  {
    eyebrow: 'Chapter four · Certified',
    title: 'Earn proof you can share.',
    body: 'Finish every lesson and get a certificate with a public link — something real to show an employer or a client.',
    image: 'portraitSmile',
    accent: 'text-violet-400',
    ring: 'bg-violet-400',
    chip: <CertificateChip />,
  },
  {
    eyebrow: 'Chapter five · Growing',
    title: 'Then take it further.',
    body: 'Land the client. Get the role. Start the side business — or come back and teach what you’ve learned. Your next chapter starts with one course.',
    image: 'highFive',
    accent: 'text-sky-400',
    ring: 'bg-sky-400',
    chip: <NextChip />,
  },
]

/** Scroll-driven story: the section pins while five chapters play out (desktop); stacked reveals on phones. */
export function JourneyStory() {
  return (
    <>
      <PinnedStory />
      <StackedStory />
    </>
  )
}

function PinnedStory() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const [active, setActive] = useState(0)
  const reduce = useNoEntrance()
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(v * CHAPTERS.length)))))
  const rail = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const railHeight = useTransform(rail, [0, 1], ['0%', '100%'])
  const chapter = CHAPTERS[active]

  return (
    <section ref={ref} aria-label="Your learning journey" className="relative hidden md:block" style={{ height: `${CHAPTERS.length * 85 + 15}vh` }}>
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_50%,rgba(60,196,137,0.10),transparent_60%)]" />
        <div className="container-page grid w-full grid-cols-12 items-center gap-10">
          {/* Copy */}
          <div className="relative col-span-5 flex gap-8">
            <div aria-hidden className="relative w-1 shrink-0 self-stretch overflow-hidden rounded-full bg-white/10">
              <motion.div className={cn('absolute inset-x-0 top-0 rounded-full transition-colors duration-500', chapter.ring)} style={{ height: railHeight }} />
            </div>
            <div className="min-h-[24rem] flex-1">
              <p className="eyebrow text-mute tabular">
                <span className={cn('transition-colors duration-500', chapter.accent)}>{String(active + 1).padStart(2, '0')}</span> / {String(CHAPTERS.length).padStart(2, '0')}
              </p>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={reduce ? false : { opacity: 0, y: 40, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={reduce ? undefined : { opacity: 0, y: -30, filter: 'blur(6px)' }}
                  transition={{ duration: 0.6, ease: EASE }}
                >
                  <p className={cn('eyebrow mt-8', chapter.accent)}>{chapter.eyebrow}</p>
                  <h3 className="display mt-4 text-[clamp(2.4rem,4.4vw,4.2rem)] leading-[0.95]">{chapter.title}</h3>
                  <p className="mt-6 max-w-md text-lg leading-relaxed text-paper/75">{chapter.body}</p>
                  {active === CHAPTERS.length - 1 && (
                    <Link href="/courses" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-paper px-6 font-semibold text-ink">
                      Find your first course <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  )}
                </motion.div>
              </AnimatePresence>
              <ol className="mt-10 flex gap-2" aria-hidden>
                {CHAPTERS.map((c, i) => (
                  <li key={c.title} className={cn('h-1.5 rounded-full transition-all duration-500', i === active ? cn('w-10', c.ring) : 'w-4 bg-white/15')} />
                ))}
              </ol>
            </div>
          </div>

          {/* Stage */}
          <div className="relative col-span-7 aspect-[5/4] max-h-[78vh]">
            {CHAPTERS.map((c, i) => (
              <motion.div
                key={c.image}
                className="absolute inset-0 overflow-hidden rounded-[2rem] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
                initial={false}
                animate={
                  reduce
                    ? { opacity: i === active ? 1 : 0 }
                    : {
                        clipPath: i <= active ? 'inset(0% 0% 0% 0% round 2rem)' : 'inset(100% 0% 0% 0% round 2rem)',
                        scale: i < active ? 0.94 : 1,
                        opacity: i < active - 1 ? 0 : 1,
                      }
                }
                transition={{ duration: 0.9, ease: EASE }}
                style={{ zIndex: i }}
              >
                <motion.div className="absolute inset-0" animate={reduce ? undefined : { scale: i === active ? 1.08 : 1.18 }} transition={{ duration: 6, ease: 'linear' }}>
                  <Image src={photo(c.image, 1400)} alt="" fill sizes="(min-width: 1024px) 55vw, 90vw" className="object-cover" priority={i === 0} />
                </motion.div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
              </motion.div>
            ))}
            <div className="absolute -bottom-6 -left-8 z-20">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={reduce ? false : { opacity: 0, y: 30, scale: 0.9, rotate: -4 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
                  exit={reduce ? undefined : { opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
                >
                  {chapter.chip}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function StackedStory() {
  return (
    <section aria-label="Your learning journey" className="space-y-16 py-6 md:hidden">
      {CHAPTERS.map((c, i) => (
        <div key={c.title} className="container-page">
          <Reveal>
            <div className="relative">
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl ring-1 ring-white/10">
                <Image src={photo(c.image, 900)} alt="" fill sizes="100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent" />
                <span className={cn('display absolute bottom-3 right-4 text-6xl text-white/80')}>{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="-mt-8 ml-3 inline-block">{c.chip}</div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <p className={cn('eyebrow mt-6', c.accent)}>{c.eyebrow}</p>
            <h3 className="display mt-3 text-4xl leading-[0.95]">{c.title}</h3>
            <p className="mt-4 leading-relaxed text-paper/75">{c.body}</p>
          </Reveal>
        </div>
      ))}
      <div className="container-page">
        <Link href="/courses" className="inline-flex h-12 items-center gap-2 rounded-full bg-paper px-6 font-semibold text-ink">
          Find your first course <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Little interface moments shown with each chapter (illustrative, not live data)
// ---------------------------------------------------------------------------

function ChipShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div aria-hidden className={cn('glass w-72 rounded-2xl p-4 text-paper shadow-2xl shadow-black/60', className)}>{children}</div>
}

function SearchChip() {
  const text = 'video editing'
  return (
    <ChipShell>
      <div className="flex items-center gap-2 rounded-full bg-black/40 px-3 py-2 text-sm">
        <Search className="size-4 text-paper/60" />
        <span className="overflow-hidden whitespace-nowrap">
          {text.split('').map((ch, i) => (
            <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 + i * 0.06 }}>
              {ch}
            </motion.span>
          ))}
        </span>
        <span className="h-4 w-px animate-pulse bg-grove-300" />
      </div>
      <motion.ul className="mt-3 space-y-1.5 text-sm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }}>
        <li className="flex items-center gap-2 rounded-lg bg-white/10 px-2 py-1.5"><Play className="size-3.5 text-grove-300" /> Mobile video editing</li>
        <li className="flex items-center gap-2 px-2 py-1 text-paper/70"><Play className="size-3.5" /> Colour grading basics</li>
      </motion.ul>
    </ChipShell>
  )
}

function PlayerChip() {
  return (
    <ChipShell>
      <div className="flex items-center gap-3">
        <span className="relative flex size-10 items-center justify-center rounded-full bg-sun-400 text-ink">
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-sun-400" />
          <Play className="relative size-4 fill-current" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Lesson 4 · Building the layout</p>
          <p className="text-xs text-paper/60">12 min · Saved for offline</p>
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
        <motion.div className="h-full rounded-full bg-sun-400" initial={{ width: '8%' }} animate={{ width: '62%' }} transition={{ duration: 2.2, delay: 0.4, ease: EASE }} />
      </div>
    </ChipShell>
  )
}

function FeedbackChip() {
  return (
    <ChipShell>
      <p className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="size-4 text-grove-300" /> Assignment submitted</p>
      <motion.div className="mt-3 rounded-xl bg-black/40 p-3 text-sm" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-flame-400"><MessageCircle className="size-3.5" /> Instructor feedback</p>
        <p className="mt-1 text-paper/80">Great pacing! Tighten the first cut by a second.</p>
      </motion.div>
    </ChipShell>
  )
}

function CertificateChip() {
  return (
    <ChipShell className="bg-paper/95 text-ink">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-violet-400 text-ink"><Award className="size-5" /></span>
        <div>
          <p className="text-sm font-semibold">Certificate of completion</p>
          <p className="flex items-center gap-1 text-xs text-ink/60"><BadgeCheck className="size-3.5 text-grove-600" /> Verified · public link</p>
        </div>
      </div>
      <motion.div className="mt-3 h-px bg-ink/10" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.6, duration: 0.8 }} style={{ originX: 0 }} />
      <p className="mt-3 font-mono text-xs text-ink/60">grove.connect/certificates/7KQ2…</p>
    </ChipShell>
  )
}

function NextChip() {
  return (
    <ChipShell>
      <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-sky-400" /> Your next chapter</p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {['New role', 'First client', 'Side business', 'Teach it'].map((t, i) => (
          <motion.span key={t} className="rounded-full bg-white/10 px-2.5 py-1" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.15 }}>
            {t}
          </motion.span>
        ))}
      </div>
    </ChipShell>
  )
}
