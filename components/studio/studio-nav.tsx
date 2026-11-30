'use client'

import { usePathname } from 'next/navigation'
import { SubNav } from '@/components/app/page-header'

const ITEMS = [
  { href: '/studio', label: 'Overview' },
  { href: '/studio/courses', label: 'Courses' },
  { href: '/studio/earnings', label: 'Earnings' },
]

export function StudioNav() {
  const pathname = usePathname()
  const current = pathname === '/studio' ? '/studio' : (ITEMS.slice(1).find((i) => pathname.startsWith(i.href))?.href ?? '/studio')
  return <SubNav items={ITEMS} current={current} label="Studio" />
}
