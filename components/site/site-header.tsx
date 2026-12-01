import Link from 'next/link'
import { SearchBox } from './search-box'
import { getCurrentUser } from '@/lib/auth/session'
import { unreadCount } from '@/lib/services/notifications'
import { Wordmark } from './logo'
import { CartLink, MobileNav, AccountMenu, HeaderShell, DesktopNav } from './header-client'

export const NAV = [
  { href: '/courses', label: 'Courses' },
  { href: '/courses?price=free', label: 'Free courses' },
  { href: '/teach', label: 'Teach' },
] as const

export async function SiteHeader() {
  const user = await getCurrentUser()
  const unread = user ? await unreadCount(user.id) : 0
  const account = user ? { name: user.fullName || user.email, email: user.email, avatarUrl: user.avatarUrl, role: user.role, unread } : null
  return (
    <HeaderShell>
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" aria-label="Grove Connect home" className="shrink-0">
          <Wordmark />
        </Link>
        <div className="hidden shrink-0 md:flex">
          <DesktopNav nav={NAV} />
        </div>
        <SearchBox className="hidden max-w-md flex-1 lg:block" />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <CartLink />
          {account ? (
            <AccountMenu account={account} />
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="rounded-full px-3 py-2 text-sm text-paper/80 hover:text-paper">
                Sign in
              </Link>
              <Link href="/signup" className="border-glow group relative overflow-hidden rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper transition-transform hover:scale-105">
                <span className="relative z-10">Join free</span>
                <span aria-hidden className="absolute inset-0 -z-0 bg-[linear-gradient(90deg,var(--color-grove-500),var(--color-sky-400),var(--color-violet-500))] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              </Link>
            </div>
          )}
          <MobileNav nav={NAV} signedIn={Boolean(account)} />
        </div>
      </div>
    </HeaderShell>
  )
}
