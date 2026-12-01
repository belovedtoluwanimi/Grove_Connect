'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Bell, Heart, LayoutDashboard, LogOut, Menu, Settings, Share2, Shield, ShoppingBag, Sparkles, Users, Video, X } from 'lucide-react'
import { useCart } from '@/lib/use-cart'
import { Avatar } from '@/components/ui/misc'
import { logOutAction } from '@/app/actions/auth'
import type { Role } from '@/lib/db/schema'

export function CartLink() {
  const count = useCart().length
  return (
    <Link href="/cart" className="relative inline-flex size-10 items-center justify-center text-paper/80 hover:text-paper" aria-label={count ? `Cart, ${count} course${count === 1 ? '' : 's'}` : 'Cart'}>
      <ShoppingBag aria-hidden className="size-5" />
      {count > 0 && <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center bg-grove-400 px-1 text-[0.65rem] font-semibold leading-4 text-ink tabular">{count}</span>}
    </Link>
  )
}

function useCloseOnNavigate(close: () => void) {
  const pathname = usePathname()
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current !== pathname) {
      last.current = pathname
      close()
    }
  }, [pathname, close])
}

type Account = { name: string; email: string; avatarUrl: string | null; role: Role; unread: number }

function accountLinks(role: Role) {
  return [
    { href: '/dashboard', label: 'My learning', icon: LayoutDashboard },
    { href: '/wishlist', label: 'Wishlist', icon: Heart },
    { href: '/plus', label: 'Grove Plus', icon: Sparkles },
    { href: '/teams', label: 'Teams', icon: Users },
    { href: '/affiliate', label: 'Affiliate program', icon: Share2 },
    ...(role === 'tutor' || role === 'admin' ? [{ href: '/studio', label: 'Tutor studio', icon: Video }] : []),
    ...(role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield }] : []),
    { href: '/notifications', label: 'Notifications', icon: Bell },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]
}

export function AccountMenu({ account }: { account: Account }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useCloseOnNavigate(() => setOpen(false))
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className="relative hidden sm:block">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" className="relative flex items-center gap-2 p-1" aria-label="Account menu">
        <Avatar name={account.name} src={account.avatarUrl} size={32} />
        {account.unread > 0 && <span className="absolute right-0 top-0 size-2.5 rounded-full bg-grove-400 ring-2 ring-ink" aria-label={`${account.unread} unread notifications`} />}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-64 border hairline bg-coal p-2 shadow-2xl shadow-black/60">
          <div className="border-b hairline px-3 pb-3 pt-2">
            <p className="truncate text-sm font-medium">{account.name}</p>
            <p className="truncate text-xs text-mute">{account.email}</p>
          </div>
          <ul className="py-1">
            {accountLinks(account.role).map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link role="menuitem" href={href} className="flex items-center gap-3 px-3 py-2 text-sm text-paper/85 hover:bg-coal-3 hover:text-paper">
                  <Icon aria-hidden className="size-4 opacity-70" />
                  {label}
                  {href === '/notifications' && account.unread > 0 && <span className="ml-auto text-xs text-grove-300 tabular">{account.unread}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <form action={logOutAction} className="border-t hairline pt-1">
            <button role="menuitem" type="submit" className="flex w-full items-center gap-3 px-3 py-2 text-sm text-paper/85 hover:bg-coal-3 hover:text-paper">
              <LogOut aria-hidden className="size-4 opacity-70" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

const noop = () => () => {}

export function MobileNav({ nav, signedIn }: { nav: readonly { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false)
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  useCloseOnNavigate(() => setOpen(false))
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} className="inline-flex size-10 items-center justify-center">
        {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
      </button>
      {open && mounted && createPortal(
        // Portalled to <body>: the header's transform/backdrop-filter would otherwise trap this
        // fixed panel inside the 64px header bar (making the menu invisible on phones).
        <div id="mobile-nav" data-lenis-prevent className="fixed inset-x-0 bottom-0 top-16 z-[60] overflow-y-auto bg-ink bg-[radial-gradient(circle_at_10%_0%,rgba(60,196,137,0.35),transparent_45%),radial-gradient(circle_at_100%_60%,rgba(240,36,107,0.28),transparent_45%),radial-gradient(circle_at_20%_100%,rgba(255,190,46,0.25),transparent_45%)]">
          <nav aria-label="Mobile" className="container-page py-6">
            <ul className="border-t hairline">
              {nav.map((item, i) => (
                <li key={item.href} className="animate-rise border-b hairline" style={{ animationDelay: `${i * 70}ms` }}>
                  <Link href={item.href} className="group flex items-baseline gap-4 py-5">
                    <span className={`eyebrow tabular ${['text-grove-300', 'text-sun-400', 'text-flame-400', 'text-violet-400'][i % 4]}`}>0{i + 1}</span>
                    <span className="display text-4xl transition-transform duration-300 group-active:translate-x-2">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-3">
              {signedIn ? (
                <>
                  <Link href="/dashboard" className="border hairline px-4 py-3 text-center">My learning</Link>
                  <Link href="/wishlist" className="border hairline px-4 py-3 text-center">Wishlist</Link>
                  <Link href="/plus" className="border hairline px-4 py-3 text-center">Grove Plus</Link>
                  <Link href="/settings" className="border hairline px-4 py-3 text-center">Settings</Link>
                  <form action={logOutAction}>
                    <button type="submit" className="w-full px-4 py-3 text-mute">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/signup" className="rounded-full bg-grove-400 px-4 py-3.5 text-center font-semibold text-ink">Join free</Link>
                  <Link href="/login" className="rounded-full border hairline px-4 py-3.5 text-center">Sign in</Link>
                </>
              )}
            </div>
          </nav>
        </div>,
        document.body,
      )}
    </div>
  )
}

/** Header chrome: transparent over the page top, frosted glass once scrolled; hides on scroll down. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 12)
      setHidden(y > 400 && y > last + 4 ? true : y < last - 4 ? false : (h) => h)
      last = y
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,border-color,transform,backdrop-filter] duration-500 ${
        scrolled ? 'border-b border-white/10 bg-ink/70 backdrop-blur-xl backdrop-saturate-150' : 'border-b border-transparent bg-transparent'
      } ${hidden ? '-translate-y-full' : 'translate-y-0'}`}
    >
      {children}
    </header>
  )
}

/** Desktop nav with an animated highlight on the active/hovered link. */
export function DesktopNav({ nav }: { nav: readonly { href: string; label: string }[] }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur">
        {nav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative block rounded-full px-4 py-1.5 text-sm transition-colors duration-300 ${active ? 'bg-white text-ink' : 'text-paper/75 hover:bg-white/10 hover:text-paper'}`}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
