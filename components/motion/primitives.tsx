'use client'

import { Children, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { cn } from '@/lib/cn'

const EASE = [0.16, 1, 0.3, 1] as const

/** Fades and lifts its children into view the first time they scroll on screen. */
export function Reveal({ children, delay = 0, y = 28, className, as = 'div' }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: 'div' | 'li' | 'section' | 'span' }) {
  const reduce = useReducedMotion()
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </Tag>
  )
}

/** Staggers the entrance of each direct child. */
export function Stagger({ children, className, itemClassName, gap = 0.08, as = 'div' }: { children: ReactNode; className?: string; itemClassName?: string; gap?: number; as?: 'div' | 'ul' | 'ol' }) {
  const reduce = useReducedMotion()
  const Tag = motion[as]
  const Item = as === 'div' ? motion.div : motion.li
  return (
    <Tag className={className} initial={reduce ? false : 'hidden'} whileInView="show" viewport={{ once: true, margin: '0px 0px -10% 0px' }} transition={{ staggerChildren: gap }}>
      {Children.map(children, (child) => (
        <Item
          className={itemClassName}
          variants={{ hidden: { opacity: 0, y: 36, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.8, ease: EASE } } }}
        >
          {child}
        </Item>
      ))}
    </Tag>
  )
}

/**
 * Headline that rises word-by-word out of a mask. Pass plain text; wrap emphasised words with
 * `*asterisks*` to render them in the animated gradient.
 */
export function KineticText({ text, className, delay = 0, stagger = 0.06, onView = false }: { text: string; className?: string; delay?: number; stagger?: number; onView?: boolean }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const play = !onView || inView
  const words: { word: string; accent: boolean }[] = []
  let accent = false
  for (const raw of text.split(' ')) {
    let w = raw
    const opens = w.startsWith('*')
    if (opens) {
      accent = true
      w = w.slice(1)
    }
    const closes = w.endsWith('*')
    if (closes) w = w.slice(0, -1)
    words.push({ word: w, accent })
    if (closes) accent = false
  }
  return (
    <span ref={ref} className={cn('inline', className)}>
      <span className="sr-only">{text.replaceAll('*', '')}</span>
      <span aria-hidden>
        {words.map(({ word, accent }, i) => (
          <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-top [margin-bottom:-0.12em]">
            <motion.span
              className={cn('inline-block will-change-transform', accent && 'text-gradient')}
              // Offset each accent word's gradient phase so colour flows across the phrase.
              style={accent ? { animationDelay: `${-i * 1.1}s` } : undefined}
              initial={reduce ? false : { y: '110%', rotate: 6 }}
              animate={play ? { y: '0%', rotate: 0 } : undefined}
              transition={{ duration: 1, delay: delay + i * stagger, ease: EASE }}
            >
              {word}
            </motion.span>
            {i < words.length - 1 && <span className="inline-block">&nbsp;</span>}
          </span>
        ))}
      </span>
    </span>
  )
}

/** Cycles through words with a vertical slide. */
export function RotatingWords({ words, className, interval = 2200 }: { words: readonly string[]; className?: string; interval?: number }) {
  const [i, setI] = useState(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setI((v) => (v + 1) % words.length), interval)
    return () => clearInterval(id)
  }, [words.length, interval, reduce])
  const colors = ['text-grove-300', 'text-sun-400', 'text-flame-400', 'text-sky-400', 'text-violet-400', 'text-ember-400']
  return (
    <span className={cn('relative inline-grid overflow-hidden align-bottom', className)}>
      <span className="sr-only">{words.join(', ')}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={words[i]}
          aria-hidden
          className={cn('col-start-1 row-start-1 whitespace-nowrap font-semibold', colors[i % colors.length])}
          initial={{ y: '100%', opacity: 0, filter: 'blur(4px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-100%', opacity: 0, filter: 'blur(4px)' }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Pulls its child gently toward the pointer. */
export function Magnetic({ children, strength = 0.35, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const x = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 })
  const y = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 })
  return (
    <motion.div
      ref={ref}
      className={cn('inline-block', className)}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse' || !ref.current) return
        const r = ref.current.getBoundingClientRect()
        x.set((e.clientX - (r.left + r.width / 2)) * strength)
        y.set((e.clientY - (r.top + r.height / 2)) * strength)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}

/** Card that tilts in 3D and casts a coloured spotlight under the cursor. */
export function TiltCard({ children, className, glow = 'rgba(60,196,137,0.35)', max = 8, ...rest }: { children: ReactNode; className?: string; glow?: string; max?: number } & Omit<ComponentProps<typeof motion.div>, 'children'>) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const rx = useSpring(0, { stiffness: 180, damping: 18 })
  const ry = useSpring(0, { stiffness: 180, damping: 18 })
  const mx = useMotionValue(50)
  const my = useMotionValue(50)
  const background = useTransform([mx, my] as MotionValue<number>[], ([x, y]) => `radial-gradient(420px circle at ${x}% ${y}%, ${glow}, transparent 60%)`)
  return (
    <motion.div
      ref={ref}
      {...rest}
      className={cn('relative [transform-style:preserve-3d]', className)}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== 'mouse' || !ref.current) return
        const r = ref.current.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        ry.set((px - 0.5) * max * 2)
        rx.set(-(py - 0.5) * max * 2)
        mx.set(px * 100)
        my.set(py * 100)
      }}
      onPointerLeave={() => {
        rx.set(0)
        ry.set(0)
      }}
    >
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover:opacity-100" style={{ background }} />
      {children}
    </motion.div>
  )
}

/** Counts up to `value` when scrolled into view. */
export function CountUp({ value, suffix = '', prefix = '', duration = 1.8, className }: { value: number; suffix?: string; prefix?: string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? value : 0)
  useEffect(() => {
    if (!inView || reduce) return
    const controls = animate(0, value, { duration, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => controls.stop()
  }, [inView, value, duration, reduce])
  return (
    <span ref={ref} className={cn('tabular', className)}>
      {prefix}
      {n.toLocaleString()}
      {suffix}
    </span>
  )
}

/** Moves its child vertically at a different speed to the page while it crosses the viewport. */
export function Parallax({ children, offset = 80, className }: { children: ReactNode; offset?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [offset, -offset])
  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  )
}
