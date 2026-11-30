import { requireRole } from '@/lib/auth/session'
import { listContactMessages, waitlistCounts } from '@/lib/services/admin'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { EmptyState, Stat } from '@/components/ui/misc'
import { buttonClass } from '@/components/ui/button'
import { HandledButton } from '@/components/admin/forms'
import { formatDate } from '@/components/admin/table'

export default async function AdminInboxPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireRole(['admin'], '/admin/inbox')
  const { show } = await searchParams
  const showAll = show === 'all'
  const [messages, waitlists] = await Promise.all([listContactMessages(showAll), waitlistCounts()])
  const count = (list: string) => waitlists.find((w) => w.list === list)?.count ?? 0
  return (
    <>
      <PageHeader title="Inbox" description="Messages from the contact form, and waitlist sign-ups." actions={<a href="/api/admin/waitlist" className={buttonClass('outline', 'sm')} download>Export waitlists (CSV)</a>} />
      <section aria-labelledby="waitlists" className="mt-8">
        <h2 id="waitlists" className="sr-only">Waitlists</h2>
        <div className="grid grid-cols-2 gap-6 sm:max-w-md">
          <Stat label="Mentorship waitlist" value={count('mentorship').toLocaleString()} />
          <Stat label="Community waitlist" value={count('community').toLocaleString()} />
        </div>
      </section>
      <div className="mt-10">
        <SubNav label="Message filter" current={showAll ? '/admin/inbox?show=all' : '/admin/inbox'} items={[{ href: '/admin/inbox', label: 'Unhandled' }, { href: '/admin/inbox?show=all', label: 'All messages' }]} />
      </div>
      {messages.length === 0 ? (
        <EmptyState className="mt-8" title={showAll ? 'No messages yet' : 'Inbox zero'} />
      ) : (
        <ul className="mt-6 border-t hairline">
          {messages.map((m) => (
            <li key={m.id} className="grid gap-4 border-b hairline py-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="eyebrow text-grove-300">{m.topic}</p>
                <p className="mt-2 font-medium">{m.name}</p>
                <a href={`mailto:${m.email}`} className="break-all text-sm text-mute underline-offset-4 hover:underline">{m.email}</a>
                <p className="mt-1 text-xs text-mute">{formatDate(m.createdAt, true)}</p>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-paper-2 md:col-span-7">{m.message}</p>
              <div className="md:col-span-2 md:text-right">{m.handledAt ? <span className="text-xs text-mute">Handled {formatDate(m.handledAt)}</span> : <HandledButton messageId={m.id} />}</div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
