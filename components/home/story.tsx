'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useLowMotion } from '@/components/motion/perf'

const STORY =
  'Before Grove was a learning platform it was a YouTube channel — friends in Oko Erin recording podcasts, debates, adventures and games, figuring out the craft as they went. We learned that talent is everywhere. The skills, tools and people to learn from are not. Grove Connect is our answer.'

/** Each word brightens as the paragraph scrolls through the viewport. */
export function ScrollStory() {
  const ref = useRef<HTMLParagraphElement>(null)
  const reduce = useLowMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] })
  const words = STORY.split(' ')
  const highlights = new Set(['YouTube', 'channel', 'talent', 'everywhere.', 'Grove', 'Connect'])
  return (
    <p ref={ref} className="display text-[clamp(1.75rem,3.6vw,3.25rem)] leading-[1.12] tracking-[-0.03em]">
      <span className="sr-only">{STORY}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} accent={highlights.has(w)} still={Boolean(reduce)}>
            {w}
          </Word>
        ))}
      </span>
    </p>
  )
}

function Word({ children, progress, range, accent, still }: { children: string; progress: MotionValue<number>; range: [number, number]; accent: boolean; still: boolean }) {
  const opacity = useTransform(progress, range, still ? [1, 1] : [0.14, 1])
  return (
    <motion.span style={{ opacity }} className={accent ? 'text-grove-700' : undefined}>
      {children}{' '}
    </motion.span>
  )
}

/** A loose stack of team photos that fans out as it scrolls into view. */
export function PhotoFan({ people }: { people: readonly { name: string; role: string; image: string }[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useLowMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const picks = people.slice(0, 4)
  const layouts = [
    { r: -14, x: -46, y: 10, tone: 'bg-sun-400' },
    { r: 9, x: 40, y: -18, tone: 'bg-flame-400' },
    { r: -4, x: -10, y: 36, tone: 'bg-grove-400' },
    { r: 15, x: 70, y: 46, tone: 'bg-violet-400' },
  ]
  return (
    <div ref={ref} className="relative mx-auto h-[420px] w-full max-w-[460px] sm:h-[480px]">
      {picks.map((p, i) => (
        <FanCard key={p.name} person={p} index={i} layout={layouts[i]} progress={scrollYProgress} still={Boolean(reduce)} />
      ))}
    </div>
  )
}

function FanCard({ person, index, layout, progress, still }: { person: { name: string; role: string; image: string }; index: number; layout: { r: number; x: number; y: number; tone: string }; progress: MotionValue<number>; still: boolean }) {
  const rotate = useTransform(progress, [0, 1], still ? [layout.r, layout.r] : [0, layout.r])
  const x = useTransform(progress, [0, 1], still ? [`${layout.x}%`, `${layout.x}%`] : ['0%', `${layout.x}%`])
  const y = useTransform(progress, [0, 1], still ? [layout.y, layout.y] : [0, layout.y])
  return (
    <motion.figure
      style={{ rotate, x, y, zIndex: index }}
      whileHover={{ scale: 1.06, rotate: 0, zIndex: 10 }}
      className="absolute left-1/2 top-1/2 -ml-[95px] -mt-[130px] w-[190px] bg-white p-2.5 pb-10 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)] sm:-ml-[110px] sm:-mt-[150px] sm:w-[220px]"
    >
      <div className="relative aspect-[4/5] overflow-hidden">
        <Image src={person.image} alt={person.name} fill sizes="220px" className="object-cover" />
        <span className={`absolute left-2 top-2 size-3 rounded-full ${layout.tone}`} />
      </div>
      <figcaption className="absolute inset-x-2.5 bottom-2.5 truncate font-mono text-[0.65rem] uppercase tracking-wider text-ink/70">{person.name}</figcaption>
    </motion.figure>
  )
}
