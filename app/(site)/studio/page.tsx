import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { getEarnings, getMonthlyEarnings, getPayoutAccount } from '@/lib/services/payouts'
import { listInstructorCourses } from '@/lib/services/courses'
import { listNotifications } from '@/lib/services/notifications'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { PageHeader } from '@/components/app/page-header'
import { Stat, EmptyState } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { EarningsChart } from '@/components/studio/earnings-chart'
import { CourseStatusBadge } from '@/components/studio/status'
import { NewCourseButton } from '@/components/studio/new-course-button'

type Attention = { title: string; detail?: string; href: string; cta: string; tone: 'danger' | 'warning' | 'info' }

export default async function StudioOverview({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireRole(['tutor'], '/studio')
  const { welcome } = await searchParams
  const [earnings, monthly, courses, notifications, payoutAccount] = await Promise.all([
    getEarnings(user.id),
    getMonthlyEarnings(user.id),
    listInstructorCourses(user.id),
    listNotifications(user.id, 6),
    getPayoutAccount(user.id),
  ])
  const tutorShare = 100 - env.platformFeeBps / 100
  const students = courses.reduce((s, c) => s + c.studentCount, 0)
  const published = courses.filter((c) => c.status === 'published').length

  const attention: Attention[] = []
  for (const c of courses.filter((c) => c.status === 'rejected')) {
    attention.push({ title: `Changes requested on “${c.title || 'Untitled course'}”`, detail: c.rejectionReason ?? undefined, href: `/studio/courses/${c.id}/edit`, cta: 'Fix and resubmit', tone: 'danger' })
  }
  for (const c of courses.filter((c) => c.status === 'draft')) {
    attention.push({ title: `“${c.title || 'Untitled course'}” is still a draft`, href: `/studio/courses/${c.id}/edit`, cta: 'Continue editing', tone: 'info' })
  }
  if (user.kycStatus === 'none') attention.push({ title: 'Verify your identity to get paid', detail: 'Payouts unlock once a Grove admin confirms your ID.', href: '/studio/earnings#identity', cta: 'Verify identity', tone: 'warning' })
  if (user.kycStatus === 'rejected') attention.push({ title: 'Identity verification was unsuccessful', detail: 'Resubmit your details to enable payouts.', href: '/studio/earnings#identity', cta: 'Resubmit', tone: 'danger' })
  if (!payoutAccount) attention.push({ title: 'Add where we should send your money', href: '/studio/earnings#payout-account', cta: 'Add payout account', tone: 'warning' })

  const firstName = user.fullName.split(' ')[0] || 'there'

  return (
    <>
      <PageHeader eyebrow="Tutor studio" title={`Hello, ${firstName}`} description="Your courses, students and earnings — all from real sales and enrolments." actions={<NewCourseButton />} />

      {(welcome || courses.length === 0) && (
        <section aria-labelledby="how-it-works" className="mt-10 border hairline bg-coal p-6 sm:p-8">
          <h2 id="how-it-works" className="display text-2xl">How teaching on Grove works</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3">
            {[
              ['01', 'Build your course', 'Plan outcomes, upload lessons and set a naira price in the course builder. Drafts save automatically.'],
              ['02', 'Get reviewed', 'A Grove reviewer checks every course before it goes live, so learners can trust the catalog.'],
              ['03', 'Earn and get paid', `You keep ${tutorShare}% of every sale. Payouts in naira once your identity is verified.`],
            ].map(([n, t, d]) => (
              <li key={n} className="border-t hairline pt-4">
                <p className="eyebrow text-grove-300 tabular">{n}</p>
                <p className="mt-2 font-medium">{t}</p>
                <p className="mt-1 text-sm text-mute">{d}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-label="Key numbers" className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Available to withdraw" value={formatMoney(earnings.available)} hint={earnings.inFlight ? `${formatMoney(earnings.inFlight)} on its way` : undefined} />
        <Stat label="Lifetime earnings" value={formatMoney(earnings.netEarnings)} hint={`${earnings.salesCount} sale${earnings.salesCount === 1 ? '' : 's'}`} />
        <Stat label="Students" value={students.toLocaleString()} />
        <Stat label="Live courses" value={published} hint={`${courses.length} total`} />
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-12">
        <section aria-labelledby="attention" className="lg:col-span-7">
          <h2 id="attention" className="eyebrow text-mute">Needs your attention</h2>
          {attention.length === 0 ? (
            <p className="mt-4 border-t hairline pt-4 text-sm text-mute">Nothing right now. Nice.</p>
          ) : (
            <ul className="mt-4 border-t hairline">
              {attention.map((a) => (
                <li key={a.title} className="flex flex-col gap-3 border-b hairline py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className={a.tone === 'danger' ? 'font-medium text-danger-400' : a.tone === 'warning' ? 'font-medium text-sun-400' : 'font-medium'}>{a.title}</p>
                    {a.detail && <p className="mt-1 text-sm text-mute">{a.detail}</p>}
                  </div>
                  <Link href={a.href} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm text-grove-300 hover:text-grove-400">
                    {a.cta} <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <h2 className="eyebrow mt-14 text-mute">Earnings, last 6 months</h2>
          <div className="mt-4">
            <EarningsChart data={monthly} />
          </div>
        </section>

        <aside className="space-y-14 lg:col-span-5">
          <section aria-labelledby="your-courses">
            <div className="flex items-baseline justify-between">
              <h2 id="your-courses" className="eyebrow text-mute">Your courses</h2>
              {courses.length > 0 && <Link href="/studio/courses" className="text-sm text-mute hover:text-paper">See all</Link>}
            </div>
            {courses.length === 0 ? (
              <EmptyState className="mt-4" title="No courses yet" action={<NewCourseButton />}>
                Start with what you already teach friends — a skill, a workflow, a craft.
              </EmptyState>
            ) : (
              <ul className="mt-4 border-t hairline">
                {courses.slice(0, 5).map((c) => (
                  <li key={c.id} className="border-b hairline">
                    <Link href={`/studio/courses/${c.id}/edit`} className="flex items-center justify-between gap-4 py-3 hover:text-grove-300">
                      <span className="min-w-0 truncate">{c.title || 'Untitled course'}</span>
                      <CourseStatusBadge status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="activity">
            <h2 id="activity" className="eyebrow text-mute">Recent activity</h2>
            {notifications.length === 0 ? (
              <p className="mt-4 border-t hairline pt-4 text-sm text-mute">Enrolments, reviews and payout updates will show up here.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <Notice tone={n.type === 'success' ? 'success' : n.type === 'warning' ? 'warning' : 'info'} title={n.title}>
                      {n.message}
                      <span className="mt-1 block text-xs opacity-70">{n.createdAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
                    </Notice>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
