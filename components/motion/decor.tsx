import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Drifting, blurred colour fields. Pure CSS — safe in server components. */
export function Aurora({ className, intensity = 1, palette = 'full' }: { className?: string; intensity?: number; palette?: 'full' | 'grove' | 'warm' }) {
  const sets = {
    full: ['var(--color-grove-500)', 'var(--color-sun-400)', 'var(--color-flame-500)', 'var(--color-violet-500)'],
    grove: ['var(--color-grove-500)', 'var(--color-sky-400)', 'var(--color-lime-300)', 'var(--color-grove-700)'],
    warm: ['var(--color-sun-400)', 'var(--color-ember-500)', 'var(--color-flame-500)', 'var(--color-violet-500)'],
  }[palette]
  const blobs = [
    'left-[-10%] top-[-20%] size-[55vmax]',
    'right-[-15%] top-[5%] size-[45vmax] [animation-delay:-6s]',
    'bottom-[-25%] left-[20%] size-[50vmax] [animation-delay:-11s]',
    'bottom-[-10%] right-[5%] size-[35vmax] [animation-delay:-3s]',
  ]
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} style={{ opacity: 0.55 * intensity }}>
      {blobs.map((pos, i) => (
        <div key={i} className={cn('aurora-blob absolute animate-blob rounded-full will-change-transform', pos)} style={{ background: `radial-gradient(circle, ${sets[i]}, transparent 62%)` }} />
      ))}
    </div>
  )
}

/** Infinite horizontal ticker. Content is duplicated once so the loop is seamless. */
export function Marquee({ children, duration = 30, reverse, className, trackClassName }: { children: ReactNode; duration?: number; reverse?: boolean; className?: string; trackClassName?: string }) {
  return (
    <div className={cn('marquee-mask flex overflow-hidden', className)}>
      <div className={cn('marquee-track flex w-max shrink-0', reverse ? 'animate-marquee-reverse' : 'animate-marquee', trackClassName)} style={{ '--marquee-duration': `${duration}s` } as CSSProperties}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  )
}

/** Four-point sparkle glyph. */
export function Sparkle({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-5', className)} style={style} fill="currentColor">
      <path d="M12 0c.6 5.6 2.9 9.4 12 12-9.1 2.6-11.4 6.4-12 12-.6-5.6-2.9-9.4-12-12C9.1 9.4 11.4 5.6 12 0Z" />
    </svg>
  )
}

/** Hero block for inner marketing pages: drifting colour, grain and a soft grid. */
export function PageGlow({ palette = 'full', className }: { palette?: 'full' | 'grove' | 'warm'; className?: string }) {
  return (
    // Full-bleed even when the parent section is a centred container.
    <div aria-hidden className={cn('pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden', className)}>
      <Aurora palette={palette} intensity={0.75} />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,#000_20%,transparent_70%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink" />
    </div>
  )
}
