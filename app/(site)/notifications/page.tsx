import type { Metadata } from 'next'
import Link from 'next/link'
import { requireUser } from '@/lib/auth/session'
import { listNotifications } from '@/lib/services/notifications'
import { markNotificationsReadAction } from '@/app/actions/learning'
import { PageHeader } from '@/components/app/page-header'
import { EmptyState } from '@/components/ui/misc'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } }

export default async function NotificationsPage() {
  const user = await requireUser('/notifications')
  const items = await listNotifications(user.id, 50)
  const unread = items.some((n) => !n.readAt)
  return (
    <div className="container-page max-w-3xl pb-20">
      <PageHeader
        title="Notifications"
        actions={unread ? <form action={async () => { 'use server'; await markNotificationsReadAction() }}><button type="submit" className="h-10 border border-current/25 px-4 text-sm hover:border-current/60">Mark all as read</button></form> : undefined}
      />
      {items.length === 0 ? (
        <EmptyState className="mt-10" title="Nothing yet">Course updates, payment confirmations and review decisions will show up here.</EmptyState>
      ) : (
        <ul className="mt-6 divide-y divide-current/10">
          {items.map((n) => (
            <li key={n.id} className={cn('flex gap-4 py-5', !n.readAt && 'relative')}>
              <span aria-hidden className={cn('mt-2 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : n.type === 'warning' ? 'bg-sun-400' : 'bg-grove-400')} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{n.title}{!n.readAt && <span className="sr-only"> (unread)</span>}</p>
                <p className="mt-1 text-sm leading-relaxed text-mute">{n.message}</p>
                <div className="mt-2 flex gap-4 text-xs text-mute">
                  <time dateTime={n.createdAt.toISOString()}>{n.createdAt.toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  {n.link && n.link.startsWith('/') && <Link href={n.link} className="text-grove-300 underline underline-offset-4">Open</Link>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
