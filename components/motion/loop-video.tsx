'use client'

import { useEffect, useRef, type ComponentProps } from 'react'

/**
 * Muted background loop that only decodes while it's on screen, and stays on its poster on
 * low-power devices (html[data-lite]) or for reduced motion. `hoverOnly` loops that only show on
 * hover are skipped entirely on touch screens, where they'd play invisibly.
 */
export function LoopVideo({ hoverOnly, ...props }: { hoverOnly?: boolean } & Omit<ComponentProps<'video'>, 'autoPlay' | 'muted' | 'loop' | 'playsInline'>) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    const still =
      document.documentElement.dataset.lite === '1' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (hoverOnly && !window.matchMedia('(hover: hover)').matches)
    if (still) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {})
      else video.pause()
    }, { rootMargin: '100px' })
    io.observe(video)
    return () => io.disconnect()
  }, [hoverOnly])
  return <video ref={ref} muted loop playsInline preload="none" {...props} />
}
