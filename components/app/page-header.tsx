import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Header for authenticated app pages (dashboard, studio, admin, settings). */
export function PageHeader({ eyebrow, title, description, actions, className }: { eyebrow?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-6 border-b hairline pb-8 pt-10 sm:flex-row sm:items-end sm:justify-between md:pt-14', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-3 text-grove-300">{eyebrow}</p>}
        <h1 className="display text-4xl sm:text-5xl">{title}</h1>
        {description && <div className="mt-3 max-w-2xl text-mute">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </div>
  )
}

/** Horizontal section navigation rendered as links (works without JS, scrolls on mobile). */
export function SubNav({ items, current, label }: { items: { href: string; label: string; count?: number }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-6 border-b hairline">
        {items.map((item) => {
          const active = current === item.href
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? 'page' : undefined} className={cn('-mb-px flex items-center gap-2 border-b-2 py-3 text-sm transition-colors', active ? 'border-grove-400 text-paper' : 'border-transparent text-mute hover:text-paper')}>
                {item.label}
                {item.count !== undefined && item.count > 0 && <span className="bg-coal-3 px-1.5 text-xs tabular">{item.count}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
