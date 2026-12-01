'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { useLiteDevice, useLowMotion } from '@/components/motion/perf'
import { ArrowRight, Award, BadgeCheck, Banknote, ChevronDown, Play } from 'lucide-react'
import { KineticText, Magnetic, RotatingWords } from '@/components/motion/primitives'
import { Aurora, Sparkle } from '@/components/motion/decor'

// Original 12s seamless loop rendered for Grove: a growing, glowing network of branches with creator
// tools blooming at the tips. ~1 MB, no audio, darker on the left so the headline stays legible.
const VIDEO = '/media/hero.mp4'
const POSTER = '/media/hero-poster.jpg'

const SKILLS = ['video editing', 'UI design', 'web development', 'motion graphics', 'content strategy', 'photography'] as const

export function Hero({ tutorShare }: { tutorShare: number }) {
  const ref = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduce = useLowMotion()
  const lite = useLiteDevice()

  // Scroll: the video sinks and zooms, the copy lifts and fades.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const videoY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '25%'])
  const videoScale = useTransform(scrollYProgress, [0, 1], [1.08, reduce ? 1.08 : 1.25])
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '-30%'])
  const copyOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0])

  // Pointer: floating cards drift against the cursor.
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 60, damping: 18 })
  const sy = useSpring(py, { stiffness: 60, damping: 18 })
  const near = { x: useTransform(sx, (v) => v * -40), y: useTransform(sy, (v) => v * -30) }
  const far = { x: useTransform(sx, (v) => v * 24), y: useTransform(sy, (v) => v * 18) }

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    // Read the pre-paint flag directly so weak devices never start decoding, even during hydration.
    if (reduce || document.documentElement.dataset.lite === '1') video.pause()
    else video.play().catch(() => {})
  }, [reduce])

  return (
    <section
      ref={ref}
      className="grain relative isolate -mt-16 flex min-h-[100svh] items-end overflow-hidden pb-14 pt-32 md:items-center md:pb-24"
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        px.set(e.clientX / window.innerWidth - 0.5)
        py.set(e.clientY / window.innerHeight - 0.5)
      }}
    >
      {/* Footage */}
      <motion.div aria-hidden className="absolute inset-0 -z-20" style={{ y: videoY, scale: videoScale }}>
        <video ref={videoRef} src={VIDEO} poster={POSTER} muted loop playsInline preload={lite ? 'none' : 'auto'} className="h-full w-full object-cover" />
      </motion.div>
      {/* Colour grade + legibility */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(115deg,rgba(8,58,39,0.7),rgba(10,11,10,0.3)_45%,rgba(90,14,42,0.4))]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/55 to-ink/30" />
      <Aurora className="-z-10" intensity={0.5} />

      {/* Floating proof cards */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 hidden lg:block">
        <motion.div style={near} className="absolute right-[7%] top-[22%]">
          <motion.div initial={{ opacity: 0, scale: 0.8, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 1.1, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
            <div className="glass animate-float rounded-2xl p-4 shadow-2xl shadow-grove-900/50 [--float-rotate:-3deg]">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-grove-400 text-ink"><Banknote className="size-5" /></span>
                <div>
                  <p className="text-sm font-semibold">Payout sent</p>
                  <p className="text-xs text-paper/60">Naira, straight to your bank</p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
        <motion.div style={far} className="absolute right-[24%] top-[52%]">
          <motion.div initial={{ opacity: 0, scale: 0.8, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 1.3, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
            <div className="glass animate-float rounded-2xl p-4 shadow-2xl shadow-violet-500/30 [--float-rotate:2deg] [animation-delay:-2s]">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-sun-400 text-ink"><Award className="size-5" /></span>
                <div>
                  <p className="text-sm font-semibold">Certificate earned</p>
                  <p className="flex items-center gap-1 text-xs text-paper/60"><BadgeCheck className="size-3.5 text-grove-300" /> Verifiable public link</p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
        <motion.div style={near} className="absolute right-[5%] top-[66%]">
          <motion.div initial={{ opacity: 0, scale: 0.8, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 1.5, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
            <div className="glass animate-float rounded-2xl px-4 py-3 shadow-2xl shadow-flame-500/30 [--float-rotate:-2deg] [animation-delay:-4s]">
              <div className="flex items-center gap-3">
                <span className="relative flex size-9 items-center justify-center rounded-full bg-flame-500 text-white">
                  <span className="absolute inset-0 animate-pulse-ring rounded-full bg-flame-500" />
                  <Play className="relative size-4 fill-current" />
                </span>
                <p className="text-sm font-semibold">Free preview lesson</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
        <motion.div style={far} className="absolute right-[34%] top-[20%] text-sun-300">
          <Sparkle className="size-8 animate-spin-slow" />
        </motion.div>
        <motion.div style={near} className="absolute right-[16%] top-[42%] text-grove-300">
          <Sparkle className="size-5 animate-spin-slow [animation-direction:reverse]" />
        </motion.div>
      </div>

      {/* Copy */}
      <motion.div style={{ y: copyY, opacity: copyOpacity }} className="container-page relative z-10">
        <motion.p
          className="glass inline-flex items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4 text-xs font-medium text-paper/90 sm:text-sm"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <span className="relative flex size-2.5">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-grove-400" />
            <span className="relative size-2.5 rounded-full bg-grove-400" />
          </span>
          Made in Kwara, Nigeria · Learn, create &amp; teach
        </motion.p>

        <h1 className="display mt-7 max-w-[13ch] text-[clamp(3.4rem,11vw,9.5rem)] leading-[0.88] tracking-[-0.045em] drop-shadow-[0_8px_40px_rgba(0,0,0,0.45)]">
          <KineticText text="Grow what *you make.*" delay={0.25} stagger={0.09} />
        </h1>

        <motion.p
          className="mt-8 max-w-xl text-lg leading-relaxed text-paper/85 md:text-2xl md:leading-snug"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.8 }}
        >
          Learn <RotatingWords words={SKILLS} /> <br className="hidden sm:block" />
          from people who do the work — and keep {tutorShare}% when you teach.
        </motion.p>

        <motion.div
          className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1 }}
        >
          <Magnetic>
            <Link
              href="/courses"
              className="border-glow group relative inline-flex h-14 items-center gap-3 overflow-hidden rounded-full bg-grove-400 px-8 text-base font-semibold text-ink shadow-[0_10px_40px_-8px_rgba(60,196,137,0.8)] transition-transform hover:scale-[1.03]"
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/60 to-transparent" />
              <span className="relative">Explore the Academy</span>
              <span className="relative flex size-8 items-center justify-center rounded-full bg-ink text-grove-300 transition-transform duration-300 group-hover:translate-x-1 group-hover:-rotate-45">
                <ArrowRight className="size-4" aria-hidden />
              </span>
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href="/teach" className="glass inline-flex h-14 items-center gap-2 rounded-full px-8 text-base font-semibold text-paper transition-colors hover:bg-white/15">
              Teach on Grove
            </Link>
          </Magnetic>
        </motion.div>
      </motion.div>

      <motion.a
        href="#ecosystem"
        aria-label="Scroll to learn more"
        className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-paper/60 hover:text-paper md:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8 }}
      >
        <span className="eyebrow text-[0.65rem]">Scroll</span>
        <span className="flex h-10 w-6 justify-center rounded-full border border-current/40 pt-2">
          <motion.span className="size-1.5 rounded-full bg-current" animate={reduce ? undefined : { y: [0, 14, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
        </span>
        <ChevronDown className="size-4" aria-hidden />
      </motion.a>
    </section>
  )
}
