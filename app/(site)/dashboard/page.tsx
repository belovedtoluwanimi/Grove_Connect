import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Gift, Heart, Sparkles } from 'lucide-react'
import { requireUser } from '@/lib/auth/session'
import { getStudentOverview } from '@/lib/services/learning'
import { listGiftsSent, listOrdersForUser, recheckPendingOrders } from '@/lib/services/orders'
import { getActivePlan } from '@/lib/services/subscriptions'
import { formatMoney } from '@/lib/money'
import { PageHeader } from '@/components/app/page-header'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, ProgressBar, Stat } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { CourseThumb } from '@/components/course/course-card'

export const metadata: Metadata = { title: 'My learning', robots: { index: false } }

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string; reset?: string; enrolled?: string }> }) {
  const user = await requireUser('/dashboard')
  const params = await searchParams
  // Backup for missed payment confirmations: unlock anything Paystack has since confirmed.
  await recheckPendingOrders(user.id).catch(() => [])
  const [{ enrolled, certificates, streak, lecturesCompleted }, orders, plan, giftsSent] = await Promise.all([getStudentOverview(user.id), listOrdersForUser(user.id), getActivePlan(user.id), listGiftsSent(user.id)])
  const inProgress = enrolled.filter((c) => !c.completedAt)
  const completed = enrolled.filter((c) => c.completedAt)
  const resume = inProgress[0]
  const firstName = user.fullName.split(' ')[0] || 'there'

  return (
    <div className="container-page pb-20">
      <PageHeader
        eyebrow="My learning"
        title={`Hi, ${firstName}.`}
        description={enrolled.length ? 'Pick up where you left off.' : 'Your courses, progress and certificates live here.'}
        actions={<ButtonLink href="/courses" variant="outline">Browse courses</ButtonLink>}
      />
      <div className="mt-6 space-y-3">
        {params.denied && <Notice tone="warning">You don’t have access to that page.</Notice>}
        {params.reset && <Notice tone="success">Your password was changed and you’re signed in.</Notice>}
        {params.enrolled && <Notice tone="success">You’re enrolled. Start whenever you’re ready.</Notice>}
      </div>

      <nav aria-label="Shortcuts" className="mt-8 grid gap-3 sm:grid-cols-3">
        <Link href="/wishlist" className="flex items-center gap-3 border hairline bg-coal px-4 py-3 text-sm hover:border-white/25">
          <Heart aria-hidden className="size-4 text-flame-400" /> <span className="flex-1">Wishlist</span> <ArrowRight aria-hidden className="size-4 text-mute" />
        </Link>
        <Link href="/plus" className="flex items-center gap-3 border hairline bg-coal px-4 py-3 text-sm hover:border-white/25">
          <Sparkles aria-hidden className="size-4 text-grove-300" />
          <span className="flex-1">{plan ? `Grove Plus · until ${plan.currentPeriodEnd.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}` : 'Get Grove Plus'}</span>
          <ArrowRight aria-hidden className="size-4 text-mute" />
        </Link>
        <Link href={plan ? '/courses?plus=1' : '/courses'} className="flex items-center gap-3 border hairline bg-coal px-4 py-3 text-sm hover:border-white/25">
          <Gift aria-hidden className="size-4 text-sun-400" />
          <span className="flex-1">{plan ? 'Browse Plus courses' : giftsSent.length ? `${giftsSent.length} gift${giftsSent.length === 1 ? '' : 's'} sent · ${giftsSent.filter((g) => g.redeemedAt).length} redeemed` : 'Gift a course'}</span>
          <ArrowRight aria-hidden className="size-4 text-mute" />
        </Link>
      </nav>

      {enrolled.length === 0 ? (
        <EmptyState className="mt-12" title="You haven’t started a course yet" action={<ButtonLink href="/courses">Find your first course</ButtonLink>}>
          Every course has free preview lessons — try a few before you commit.
        </EmptyState>
      ) : (
        <>
          {resume && (
            <section aria-labelledby="resume-heading" className="mt-12 grid gap-6 border hairline bg-coal p-5 sm:p-8 md:grid-cols-12 md:items-center">
              <CourseThumb src={resume.thumbnailUrl} title={resume.title} className="md:col-span-4" sizes="(min-width: 768px) 360px, 100vw" />
              <div className="md:col-span-8">
                <p className="eyebrow text-grove-300">Continue</p>
                <h2 id="resume-heading" className="display mt-3 text-3xl">{resume.title}</h2>
                {resume.nextLectureTitle && <p className="mt-2 text-mute">Next: {resume.nextLectureTitle}</p>}
                <div className="mt-6 flex items-center gap-4">
                  <ProgressBar value={resume.percent} label={`${resume.title} progress`} className="max-w-xs" />
                  <span className="text-sm text-mute tabular">{resume.percent}%</span>
                </div>
                <ButtonLink href={`/learn/${resume.slug}`} className="mt-6">Resume <ArrowRight aria-hidden className="size-4" /></ButtonLink>
              </div>
            </section>
          )}

          <section aria-label="Your stats" className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
            <Stat label="Enrolled" value={enrolled.length} />
            <Stat label="Lessons done" value={lecturesCompleted} />
            <Stat label="Certificates" value={certificates.length} />
            <Stat label="Day streak" value={streak} hint={streak ? 'Keep it going today' : 'Finish a lesson to start one'} />
          </section>

          {inProgress.length > 0 && (
            <section aria-labelledby="progress-heading" className="mt-16">
              <h2 id="progress-heading" className="display text-2xl">In progress</h2>
              <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {inProgress.map((c) => (
                  <li key={c.courseId} className="group relative">
                    <CourseThumb src={c.thumbnailUrl} title={c.title} />
                    <h3 className="display mt-4 text-lg leading-tight">
                      <Link href={`/learn/${c.slug}`} className="after:absolute after:inset-0">{c.title}</Link>
                    </h3>
                    <p className="mt-1 text-sm text-mute">{c.instructorName}</p>
                    <div className="mt-4 flex items-center gap-3">
                      <ProgressBar value={c.percent} label={`${c.title} progress`} />
                      <span className="shrink-0 text-xs text-mute tabular">{c.completedLectures}/{c.totalLectures}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {completed.length > 0 && (
            <section aria-labelledby="done-heading" className="mt-16">
              <h2 id="done-heading" className="display text-2xl">Completed</h2>
              <ul className="mt-6 divide-y divide-current/10 border-y hairline">
                {completed.map((c) => (
                  <li key={c.courseId} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <Link href={`/learn/${c.slug}`} className="font-medium hover:text-grove-300">{c.title}</Link>
                    <span className="text-sm text-mute">Finished {c.completedAt!.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {certificates.length > 0 && (
        <section aria-labelledby="certs-heading" className="mt-16">
          <h2 id="certs-heading" className="display text-2xl">Certificates</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {certificates.map((c) => (
              <li key={c.code} className="border hairline p-5">
                <p className="eyebrow text-mute">Certificate · {c.issuedAt.toLocaleDateString('en-NG', { month: 'short', year: 'numeric' })}</p>
                <p className="display mt-3 text-lg leading-tight">{c.courseTitle}</p>
                <Link href={`/certificates/${c.code}`} className="mt-4 inline-block text-sm text-grove-300 underline underline-offset-4">View and share</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {orders.length > 0 && (
        <section aria-labelledby="orders-heading" className="mt-16">
          <h2 id="orders-heading" className="display text-2xl">Purchases</h2>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-mute">
                <tr className="border-b hairline"><th className="py-3 font-normal">Date</th><th className="py-3 font-normal">Reference</th><th className="py-3 font-normal">Items</th><th className="py-3 font-normal">Total</th><th className="py-3 font-normal">Status</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.reference} className="border-b hairline">
                    <td className="py-3">{o.createdAt.toLocaleDateString('en-NG')}</td>
                    <td className="py-3 font-mono text-xs">{o.reference}</td>
                    <td className="py-3 tabular">{o.itemCount}</td>
                    <td className="py-3 tabular">{formatMoney(o.totalAmount, o.currency)}</td>
                    <td className="py-3 capitalize">{o.status === 'pending' ? <Link href={`/checkout/complete?reference=${o.reference}`} className="underline underline-offset-4">Pending — check</Link> : o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(user.role === 'student') && (
        <section className="mt-20 grid gap-6 border-t hairline pt-10 md:grid-cols-12">
          <p className="display text-2xl md:col-span-8">Know something others want to learn? Teach it on Grove.</p>
          <div className="md:col-span-4 md:text-right"><ButtonLink href="/teach" variant="outline">How teaching works</ButtonLink></div>
        </section>
      )}
    </div>
  )
}
