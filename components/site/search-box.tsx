'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BookOpen, LayoutGrid, Search, User } from 'lucide-react'
import { cn } from '@/lib/cn'

type Suggestion = { kind: 'course' | 'category' | 'instructor'; label: string; href: string; sub?: string }

const ICON = { course: BookOpen, category: LayoutGrid, instructor: User } as const

/**
 * Course search with suggestions as you type. Works as a plain GET form without JS; with JS it
 * shows a keyboard-navigable listbox (↑/↓, Enter, Escape) fed by /api/search/suggest.
 */
export function SearchBox({
  variant = 'header',
  defaultValue = '',
  placeholder = 'Search for anything',
  hidden,
  className,
}: {
  variant?: 'header' | 'hero' | 'page'
  defaultValue?: string
  placeholder?: string
  /** Extra query params to keep (e.g. the current category on the catalog page). */
  hidden?: Record<string, string | undefined>
  className?: string
}) {
  const router = useRouter()
  const id = useId()
  const listId = `${id}-list`
  const [value, setValue] = useState(defaultValue)
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = value.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((body: { results?: Suggestion[] }) => {
          setItems(body.results ?? [])
          setActive(-1)
        })
        .catch(() => {})
    }, 180)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [value])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Suggestions only make sense for 2+ characters; stale results for shorter input are hidden, not cleared.
  const showList = open && value.trim().length >= 2 && items.length > 0

  function go(href: string) {
    setOpen(false)
    router.push(href)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && value.trim().length >= 2 && items.length) {
      e.preventDefault()
      setOpen(true)
      setActive((i) => (i + 1) % items.length)
    } else if (e.key === 'ArrowUp' && showList) {
      e.preventDefault()
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault()
      go(items[active].href)
    }
  }

  const styles = {
    header: { form: 'relative', wrap: 'relative', input: 'h-10 w-full rounded-full border border-white/10 bg-white/[0.04] pl-10 pr-4 text-sm text-paper placeholder:text-paper/45 focus:border-grove-400/60 focus:outline-none', icon: 'left-3.5 size-4 text-paper/50', button: null },
    hero: {
      form: 'glass flex items-center gap-2 rounded-full p-1.5 pl-5 shadow-[0_10px_40px_-8px_rgba(60,196,137,0.5)]',
      wrap: 'relative min-w-0 flex-1',
      input: 'h-12 w-full bg-transparent pl-8 text-base text-paper placeholder:text-paper/50 focus:outline-none',
      icon: 'left-0 size-5 text-paper/60',
      button: 'h-12 shrink-0 rounded-full bg-grove-400 px-6 text-base font-semibold text-ink transition-transform hover:scale-[1.03]',
    },
    page: {
      form: 'flex gap-2',
      wrap: 'relative flex-1',
      input: 'h-12 w-full border border-current/20 bg-transparent pl-10 pr-3.5 text-[0.95rem] placeholder:text-current/40 focus:border-grove-400 focus:outline-none',
      icon: 'left-3.5 size-4 text-mute',
      button: 'h-12 bg-paper px-5 text-sm font-medium text-ink hover:bg-paper-2',
    },
  }[variant]

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <form action="/courses" role="search" className={styles.form} onSubmit={() => setOpen(false)}>
        {hidden && Object.entries(hidden).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <div className={styles.wrap}>
          <label htmlFor={`${id}-input`} className="sr-only">Search courses</label>
          <Search aria-hidden className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2', styles.icon)} />
          <input
            id={`${id}-input`}
            name="q"
            type="search"
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className={styles.input}
          />
        </div>
        {styles.button && (
          <button type="submit" className={styles.button}>
            Search
          </button>
        )}
      </form>
      {showList && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-white/10 bg-coal p-1.5 text-left shadow-2xl shadow-black/60">
          {items.map((s, i) => {
            const Icon = ICON[s.kind]
            return (
              <li
                key={`${s.kind}-${s.href}`}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(s.href)}
                onMouseEnter={() => setActive(i)}
                className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm', i === active ? 'bg-white/10 text-paper' : 'text-paper/85')}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-mute" />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                {s.sub && <span className="shrink-0 truncate text-xs text-mute">{s.sub}</span>}
                {s.kind === 'category' && <span className="shrink-0 text-xs text-mute">Category</span>}
              </li>
            )
          })}
          <li role="presentation" className="border-t hairline mt-1 px-3 pb-1 pt-2">
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/courses?q=${encodeURIComponent(value.trim())}`)} className="text-xs text-grove-300 hover:text-grove-100">
              See all results for “{value.trim()}”
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
