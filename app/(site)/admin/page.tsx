import Link from 'next/link'
import { ArrowRight, CheckCircle2, CircleDashed } from 'lucide-react'
import { integrationStatus } from '@/lib/integrations'
import { requireRole } from '@/lib/auth/session'
import { getPendingCounts, getPlatformStats, recentAudit } from '@/lib/services/admin'
import { PageHeader } from '@/components/app/page-header'
import { Stat, EmptyState } from '@/components/ui/misc'
import { formatMoney } from '@/lib/money'
import { formatDate } from '@/components/admin/table'

export default async function AdminOverviewPage() {
  await requireRole(['admin'], '/admin')
  const [counts, stats, audit] = await Promise.all([getPendingCounts(), getPlatformStats(), recentAudit()])
  const attention = [
    { href: '/admin/review', label: 'Courses awaiting review', count: counts.review },
    { href: '/admin/payouts', label: 'Payouts pending or processing', count: counts.payouts },
    { href: '/admin/users?filter=kyc', label: 'Identity verifications to review', count: counts.kyc },
    { href: '/admin/inbox', label: 'Unhandled contact messages', count: counts.inbox },
  ]
  const totalAttention = attention.reduce((s, a) => s + a.count, 0)
  const integrations = integrationStatus()
  const off = integrations.filter((i) => !i.enabled)
  return (
    <>
      <PageHeader title="Overview" description={totalAttention ? `${totalAttention} item${totalAttention === 1 ? ' needs' : 's need'} your attention.` : 'Nothing is waiting on you right now.'} />

      <section aria-labelledby="attention" className="mt-10">
        <h2 id="attention" className="eyebrow text-mute">Needs attention</h2>
        <ul className="mt-4 border-t hairline">
          {attention.map((a) => (
            <li key={a.href} className="border-b hairline">
              <Link href={a.href} className="group flex items-center gap-4 py-4 hover:bg-coal">
                <span className={`display w-12 text-2xl tabular ${a.count ? 'text-grove-300' : 'text-mute-2'}`}>{a.count}</span>
                <span className="flex-1">{a.label}</span>
                <ArrowRight aria-hidden className="size-4 text-mute transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="setup" className="mt-14">
        <h2 id="setup" className="eyebrow text-mute">Setup status</h2>
        <p className="mt-2 text-sm text-mute">
          {off.length === 0
            ? 'Every integration is configured.'
            : `${off.length} integration${off.length === 1 ? ' is' : 's are'} off. Add the listed environment variables in your hosting provider (e.g. Vercel → Settings → Environment Variables), then redeploy.`}
        </p>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {integrations.map((i) => (
            <li key={i.key} className={`rounded-2xl border p-4 ${i.enabled ? 'border-grove-500/40 bg-grove-900/20' : 'border-sun-500/40 bg-sun-500/5'}`}>
              <p className="flex items-center gap-2 font-medium">
                {i.enabled ? <CheckCircle2 aria-hidden className="size-4 text-grove-300" /> : <CircleDashed aria-hidden className="size-4 text-sun-400" />}
                {i.name}
                <span className={`ml-auto text-xs ${i.enabled ? 'text-grove-300' : 'text-sun-400'}`}>{i.enabled ? 'On' : 'Off'}</span>
              </p>
              {!i.enabled && <p className="mt-2 text-sm text-mute">{i.impact}</p>}
              <p className="mt-2 text-xs text-mute">
                Variables: {i.vars.map((v) => <code key={v} className="mr-1.5 rounded bg-white/5 px-1.5 py-0.5 font-mono text-paper/80">{v}</code>)}
              </p>
              {i.urls?.map((u) => (
                <p key={u.label} className="mt-1.5 text-xs text-mute">
                  {u.label}: <code className="break-all font-mono text-paper/80">{u.value}</code>
                </p>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="numbers" className="mt-14">
        <h2 id="numbers" className="eyebrow text-mute">Platform</h2>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
          <Stat label="Students" value={stats.students.toLocaleString()} />
          <Stat label="Tutors" value={stats.tutors.toLocaleString()} hint={`${stats.admins} admin${stats.admins === 1 ? '' : 's'}`} />
          <Stat label="Published courses" value={stats.published.toLocaleString()} />
          <Stat label="Paid orders" value={stats.paid_orders.toLocaleString()} />
          <Stat label="Gross sales" value={formatMoney(stats.gross)} />
          <Stat label="Grove fees" value={formatMoney(stats.fees)} />
          <Stat label="Tutor earnings" value={formatMoney(stats.tutor_earnings)} />
          <Stat label="Paid out" value={formatMoney(stats.paid_out)} hint={`${formatMoney(stats.tutor_earnings - stats.paid_out)} still owed or held`} />
        </div>
      </section>

      <section aria-labelledby="audit" className="mt-14">
        <h2 id="audit" className="eyebrow text-mute">Recent admin activity</h2>
        {audit.length === 0 ? (
          <EmptyState className="mt-4" title="No admin actions yet" />
        ) : (
          <ul className="mt-4 border-t hairline text-sm">
            {audit.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 border-b hairline py-3 sm:flex-row sm:items-baseline sm:gap-4">
                <span className="w-44 shrink-0 text-xs text-mute tabular">{formatDate(a.createdAt, true)}</span>
                <span className="font-mono text-xs text-grove-300">{a.action}</span>
                <span className="text-mute">
                  by {a.actorName ?? 'deleted user'} · {a.targetType} <span className="font-mono text-xs">{a.targetId.slice(0, 8)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
