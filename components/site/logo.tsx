import Image from 'next/image'
import { cn } from '@/lib/cn'

/**
 * The original Grove Connect logo (public/grove-logo.png — the same file the first site used).
 * Do not redraw or recolour it; it sits in a dark rounded tile so it reads on any background.
 */
export function GroveMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-ink p-1', className)}
      style={{ width: size, height: size }}
    >
      <Image src="/grove-logo.png" alt="" width={size - 8} height={size - 8} className="object-cover transition-transform duration-500 group-hover:scale-110" priority />
    </span>
  )
}

export function Wordmark({ className, sub }: { className?: string; sub?: string }) {
  return (
    <span className={cn('group inline-flex items-center gap-3', className)}>
      <GroveMark />
      <span className="text-xl font-bold leading-none tracking-tight text-white">
        Grove<span className="text-grove-400"> {sub ?? 'Connect'}</span>
      </span>
    </span>
  )
}
