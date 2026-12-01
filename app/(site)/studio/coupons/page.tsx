import { requireRole } from '@/lib/auth/session'
import { listCoupons } from '@/lib/services/coupons'
import { listInstructorCourses } from '@/lib/services/courses'
import { SITE } from '@/lib/site'
import { PageHeader } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { CopyText, CouponForm, CouponToggle } from '@/components/studio/instructor-forms'

export const metadata = { title: 'Coupons' }

function status(c: { active: boolean; expiresAt: Date | null; maxRedemptions: number | null; redemptionCount: number }) {
  if (!c.active) return { label: 'Off', tone: 'neutral' as const }
  if (c.expiresAt && c.expiresAt <= new Date()) return { label: 'Expired', tone: 'neutral' as const }
  if (c.maxRedemptions !== null && c.redemptionCount >= c.maxRedemptions) return { label: 'Used up', tone: 'sun' as const }
  return { label: 'Live', tone: 'grove' as const }
}

export default async function CouponsPage() {
  const user = await requireRole(['tutor'], '/studio/coupons')
  const [courses, coupons] = await Promise.all([listInstructorCourses(user.id), listCoupons(user)])
  const sellable = courses.filter((c) => c.status === 'published' && c.priceAmount > 0)
  const isAdmin = user.role === 'admin'

  return (
    <>
      <PageHeader
        eyebrow="Tutor studio"
        title="Coupons"
        description="Share a discount code with your audience, or a link that applies it automatically. Discounts come off the price before Grove’s fee, so the split stays the same."
      />
      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <section aria-labelledby="new-coupon" className="lg:col-span-5">
          <h2 id="new-coupon" className="display text-2xl">New coupon</h2>
          <div className="mt-6">
            {sellable.length === 0 && !isAdmin ? (
              <EmptyState title="No paid courses yet">Coupons work on published, paid courses.</EmptyState>
            ) : (
              <CouponForm courses={sellable.map((c) => ({ id: c.id, title: c.title }))} isAdmin={isAdmin} />
            )}
          </div>
        </section>
        <section aria-labelledby="your-coupons" className="lg:col-span-7">
          <h2 id="your-coupons" className="display text-2xl">{isAdmin ? 'All coupons' : 'Your coupons'}</h2>
          {coupons.length === 0 ? (
            <EmptyState className="mt-6" title="No coupons yet">Codes you create will appear here with how often they’ve been used.</EmptyState>
          ) : (
            <ul className="mt-6 divide-y divide-current/10 border-y hairline">
              {coupons.map(({ coupon: c, courseTitle, courseSlug }) => {
                const s = status(c)
                const link = courseSlug ? `${SITE.url}/courses/${courseSlug}?couponCode=${encodeURIComponent(c.code)}` : `${SITE.url}/courses`
                return (
                  <li key={c.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-semibold">{c.code}</span>
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {c.autoApply && <Badge tone="sun">Auto-applied</Badge>}
                      </p>
                      <p className="mt-1 text-sm text-mute">
                        {c.percentOff}% off · {courseTitle ?? 'All courses'} · {c.redemptionCount}
                        {c.maxRedemptions !== null ? ` / ${c.maxRedemptions}` : ''} used
                        {c.expiresAt ? ` · until ${c.expiresAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-mute">
                        <span className="truncate">{link}</span>
                        <CopyText text={link} label="Copy link" />
                      </p>
                    </div>
                    <div className="shrink-0">
                      <CouponToggle id={c.id} active={c.active} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
