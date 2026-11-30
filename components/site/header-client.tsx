'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Bell, LayoutDashboard, LogOut, Menu, Settings, Shield, ShoppingBag, Video, X } from 'lucide-react'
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

export function MobileNav({ nav, signedIn }: { nav: readonly { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false)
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
      {open && (
        <div id="mobile-nav" className="fixed inset-x-0 bottom-0 top-16 z-50 overflow-y-auto bg-ink">
          <nav aria-label="Mobile" className="container-page py-6">
            <ul className="border-t hairline">
              {nav.map((item, i) => (
                <li key={item.href} className="border-b hairline">
                  <Link href={item.href} className="flex items-baseline gap-4 py-5">
                    <span className="eyebrow text-mute tabular">0{i + 1}</span>
                    <span className="display text-3xl">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-3">
              {signedIn ? (
                <>
                  <Link href="/dashboard" className="border hairline px-4 py-3 text-center">My learning</Link>
                  <Link href="/settings" className="border hairline px-4 py-3 text-center">Settings</Link>
                  <form action={logOutAction}>
                    <button type="submit" className="w-full px-4 py-3 text-mute">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/signup" className="bg-paper px-4 py-3 text-center font-medium text-ink">Join free</Link>
                  <Link href="/login" className="border hairline px-4 py-3 text-center">Sign in</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </div>
  )
}
