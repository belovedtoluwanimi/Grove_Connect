'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Lenis from 'lenis'
import { useLiteDevice } from '@/components/motion/perf'
import { motion, useScroll, useSpring } from 'motion/react'

/** App areas with their own scroll containers and editors — keep native scrolling there. */
const APP_PREFIXES = ['/studio', '/admin', '/dashboard', '/settings', '/notifications', '/cart', '/checkout']

/** Inertial smooth scrolling for the public site. Off for reduced motion and touch-first devices. */
export function SmoothScroll() {
  const pathname = usePathname()
  const lite = useLiteDevice()
  const enabled = !lite && !APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))

  useEffect(() => {
    if (!enabled) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia('(pointer: coarse)').matches
    if (reduce || coarse || document.documentElement.dataset.lite === '1') return
    const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), anchors: { offset: -80 } })
    let frame = requestAnimationFrame(function raf(time) {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    })
    ;(window as unknown as { __lenis?: Lenis }).__lenis = lenis
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      delete (window as unknown as { __lenis?: Lenis }).__lenis
    }
  }, [enabled])

  useEffect(() => {
    ;(window as unknown as { __lenis?: Lenis }).__lenis?.scrollTo(0, { immediate: true })
  }, [pathname])

  return null
}

/** A thin multi-colour bar across the top of the viewport that fills as you scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 })
  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-[linear-gradient(90deg,var(--color-grove-400),var(--color-sun-400),var(--color-flame-400),var(--color-violet-400))]"
    />
  )
}

/** A soft coloured light that trails the pointer on mouse/trackpad devices. */
export function CursorGlow() {
  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const el = document.getElementById('cursor-glow')
    if (!fine || reduce || !el) return
    let x = window.innerWidth / 2
    let y = window.innerHeight / 2
    let cx = x
    let cy = y
    let frame = 0
    if (document.documentElement.dataset.lite === '1') return
    const tick = () => {
      cx += (x - cx) * 0.12
      cy += (y - cy) * 0.12
      el.style.transform = `translate3d(${cx - 200}px, ${cy - 200}px, 0)`
      // Sleep once settled instead of running every frame forever.
      frame = Math.abs(x - cx) + Math.abs(y - cy) > 0.5 ? requestAnimationFrame(tick) : 0
    }
    const onMove = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      el.style.opacity = '1'
      if (!frame) frame = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <div
      id="cursor-glow"
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[1] size-[400px] rounded-full opacity-0 will-change-transform transition-opacity duration-700"
      style={{ background: 'radial-gradient(circle, rgba(60,196,137,0.1), rgba(155,123,255,0.05) 40%, transparent 68%)' }}
    />
  )
}
