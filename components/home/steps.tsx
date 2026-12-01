'use client'

import { useRef } from 'react'
import { motion, useInView, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useLowMotion } from '@/components/motion/perf'
import { Award, CreditCard, Eye, WifiOff, type LucideIcon } from 'lucide-react'

const STEPS: { title: string; body: string; icon: LucideIcon; bg: string; ink: string; glyph: string }[] = [
  { title: 'Preview first', body: 'Watch free preview lessons before you pay, so you know the tutor’s style suits you.', icon: Eye, bg: 'bg-[linear-gradient(135deg,#3cc489,#0f6b47)]', ink: 'text-ink', glyph: 'text-grove-100/25' },
  { title: 'Pay in naira', body: 'Checkout through Paystack with card, bank transfer or USSD. Access unlocks the moment payment is confirmed.', icon: CreditCard, bg: 'bg-[linear-gradient(135deg,#ffd76a,#f5a300)]', ink: 'text-ink', glyph: 'text-white/30' },
  { title: 'Learn offline', body: 'Save video lessons to your device and keep learning when your data runs out.', icon: WifiOff, bg: 'bg-[linear-gradient(135deg,#ff7a45,#f0246b)]', ink: 'text-white', glyph: 'text-white/20' },
  { title: 'Earn a certificate', body: 'Finish every lesson to get a certificate with a public link anyone can verify.', icon: Award, bg: 'bg-[linear-gradient(135deg,#9b7bff,#3fd0ff)]', ink: 'text-ink', glyph: 'text-white/25' },
]

/** Cards pin one after another and the earlier ones shrink back, like a deck being dealt. */
export function StackedSteps() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return (
    <div ref={ref} className="relative mt-14">
      {STEPS.map((step, i) => (
        <StepCard key={step.title} step={step} index={i} total={STEPS.length} progress={scrollYProgress} />
      ))}
    </div>
  )
}

function StepCard({ step, index, total, progress }: { step: (typeof STEPS)[number]; index: number; total: number; progress: MotionValue<number> }) {
  const reduce = useLowMotion()
  const target = 1 - (total - index) * 0.04
  const scale = useTransform(progress, [index / total, 1], reduce ? [1, 1] : [1, target])
  const Icon = step.icon
  return (
    <div className="sticky h-[78vh] max-h-[640px] min-h-[420px]" style={{ top: `calc(6rem + ${index * 1.75}rem)` }}>
      <motion.article
        style={{ scale }}
        className={`relative flex h-[min(70vh,560px)] origin-top flex-col justify-between overflow-hidden rounded-[2rem] p-7 shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.6)] sm:p-12 ${step.bg} ${step.ink}`}
      >
        <span aria-hidden className={`display pointer-events-none absolute -bottom-16 -right-4 select-none text-[16rem] leading-none sm:text-[22rem] ${step.glyph}`}>
          0{index + 1}
        </span>
        <div className="flex items-center justify-between">
          <span className="eyebrow rounded-full border border-current/30 px-3 py-1 tabular">Step 0{index + 1}</span>
          <span className="flex size-14 items-center justify-center rounded-2xl bg-black/15 backdrop-blur sm:size-16">
            <Icon aria-hidden className="size-7 sm:size-8" />
          </span>
        </div>
        <div className="relative max-w-xl">
          <h3 className="display text-[clamp(2.5rem,6vw,5rem)] leading-[0.95]">{step.title}</h3>
          <p className="mt-5 text-lg leading-relaxed opacity-85 sm:text-xl">{step.body}</p>
        </div>
      </motion.article>
    </div>
  )
}

/** Conic ring that fills to the tutor's share when scrolled into view. */
export function ShareRing({ share }: { share: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-15% 0px' })
  const reduce = useLowMotion()
  const r = 120
  const c = 2 * Math.PI * r
  return (
    <div ref={ref} className="relative mx-auto aspect-square w-full max-w-[340px]">
      <div aria-hidden className="absolute inset-6 animate-spin-slow rounded-full bg-[conic-gradient(from_0deg,var(--color-grove-400),var(--color-sun-400),var(--color-flame-400),var(--color-violet-400),var(--color-grove-400))] opacity-40 blur-2xl" />
      <svg viewBox="0 0 280 280" className="relative -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="share-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d8ff5c" />
            <stop offset="50%" stopColor="#3cc489" />
            <stop offset="100%" stopColor="#3fd0ff" />
          </linearGradient>
        </defs>
        <circle cx="140" cy="140" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="22" />
        <motion.circle
          cx="140"
          cy="140"
          r={r}
          fill="none"
          stroke="url(#share-grad)"
          strokeWidth="22"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - share / 100) : c }}
          animate={inView ? { strokeDashoffset: c * (1 - share / 100) } : undefined}
          transition={{ duration: 2, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="display text-gradient-grove text-7xl tabular sm:text-8xl">{share}%</span>
        <span className="eyebrow mt-2 text-paper/70">yours, every sale</span>
      </div>
    </div>
  )
}
