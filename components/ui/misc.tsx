import type { ReactNode } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/cn'

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'grove' | 'sun' | 'danger'; className?: string }) {
  const tones = {
    neutral: 'border-current/25 text-current/80',
    grove: 'border-grove-500/50 text-grove-300 [.surface-paper_&]:text-grove-700',
    sun: 'border-sun-500/50 text-sun-400 [.surface-paper_&]:text-[#8a5a10]',
    danger: 'border-danger-500/50 text-danger-400',
  }
  return <span className={cn('eyebrow inline-flex items-center gap-1 border px-2 py-0.5 text-[0.68rem]', tones[tone], className)}>{children}</span>
}

export function SectionHeader({ index, eyebrow, title, intro, className, children }: { index?: string; eyebrow?: string; title: ReactNode; intro?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('grid gap-6 border-t hairline pt-6 md:grid-cols-12', className)}>
      <p className="eyebrow opacity-70 md:col-span-3">
        {index && <span className="mr-3 tabular">{index}</span>}
        {eyebrow}
      </p>
      <div className="md:col-span-9">
        <h2 className="display text-display-md">{title}</h2>
        {intro && <div className="mt-4 max-w-2xl text-lg leading-relaxed opacity-75">{intro}</div>}
        {children}
      </div>
    </div>
  )
}

export function EmptyState({ title, children, action, className }: { title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('border border-dashed hairline px-6 py-12 text-center', className)}>
      <p className="display text-xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm opacity-70">{children}</div>}
      {action && <div className="mt-6 flex justify-center gap-3">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse bg-current/8', className)} />
}

export function ProgressBar({ value, label, className }: { value: number; label?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label ?? 'Progress'} className={cn('h-1 w-full bg-current/12', className)}>
      <div className="h-full bg-grove-400 transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Stars({ rating, count, className }: { rating: number | null; count?: number; className?: string }) {
  if (rating === null || rating === undefined) return <span className={cn('text-xs opacity-60', className)}>New</span>
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm tabular', className)}>
      <Star aria-hidden className="size-3.5 fill-sun-400 text-sun-400" />
      <span className="font-medium">{rating.toFixed(1)}</span>
      {count !== undefined && <span className="opacity-60">({count.toLocaleString()})</span>}
      <span className="sr-only">out of 5</span>
    </span>
  )
}

export function Avatar({ name, src, size = 40, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '·'
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-coal-3 text-paper', className)} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatars come from several hosts and are tiny
        <img src={src} alt="" width={size} height={size} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span aria-hidden className="font-medium">{initials}</span>
      )}
    </span>
  )
}

export function Stat({ label, value, hint, className }: { label: string; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn('border-t hairline pt-4', className)}>
      <p className="eyebrow opacity-60">{label}</p>
      <p className="display mt-2 text-3xl tabular">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-60">{hint}</p>}
    </div>
  )
}
