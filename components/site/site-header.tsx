import Link from 'next/link'
import { getCurrentUser } from '@/lib/auth/session'
import { unreadCount } from '@/lib/services/notifications'
import { Wordmark } from './logo'
import { CartLink, MobileNav, AccountMenu } from './header-client'

export const NAV = [
  { href: '/courses', label: 'Academy' },
  { href: '/teach', label: 'Teach' },
  { href: '/community', label: 'Community' },
  { href: '/about', label: 'About' },
] as const

export async function SiteHeader() {
  const user = await getCurrentUser()
  const unread = user ? await unreadCount(user.id) : 0
  const account = user ? { name: user.fullName || user.email, email: user.email, avatarUrl: user.avatarUrl, role: user.role, unread } : null
  return (
    <header className="sticky top-0 z-50 border-b hairline bg-ink/92 backdrop-blur-md supports-[backdrop-filter]:bg-ink/80">
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" aria-label="Grove Connect home" className="shrink-0">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="px-3 py-2 text-sm text-paper/75 transition-colors hover:text-paper">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <CartLink />
          {account ? (
            <AccountMenu account={account} />
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="px-3 py-2 text-sm text-paper/80 hover:text-paper">
                Sign in
              </Link>
              <Link href="/signup" className="bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-2">
                Join free
              </Link>
            </div>
          )}
          <MobileNav nav={NAV} signedIn={Boolean(account)} />
        </div>
      </div>
    </header>
  )
}
