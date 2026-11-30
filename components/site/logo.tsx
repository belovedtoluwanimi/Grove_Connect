import { cn } from '@/lib/cn'

/** The Grove mark: a rounded “G” whose inner stroke points back to the centre — connection. */
export function GroveMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 5.5H11.5a6 6 0 0 0-6 6v9a6 6 0 0 0 6 6h9a6 6 0 0 0 6-6v-1.5" />
      <path d="M12 21v-9h7" />
      <path d="M16 16l5 5" />
      <circle cx="26.5" cy="12.5" r="0.6" fill="currentColor" />
    </svg>
  )
}

export function Wordmark({ className, sub }: { className?: string; sub?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <GroveMark className="text-grove-400" />
      <span className="display text-[1.35rem] leading-none tracking-[-0.04em]">
        Grove{sub ? <span className="ml-1.5 font-normal opacity-60">{sub}</span> : <span className="font-normal opacity-60"> Connect</span>}
      </span>
    </span>
  )
}
