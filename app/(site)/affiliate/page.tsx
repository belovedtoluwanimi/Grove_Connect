import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { SITE } from '@/lib/site'
import { getAffiliateStats, getOrCreateReferralCode, REFERRAL_COOKIE_DAYS } from '@/lib/services/affiliates'
import { getEarnings, getPayoutAccount, ID_TYPES } from '@/lib/services/payouts'
import { isPaystackConfigured } from '@/lib/services/paystack'
import { PageHeader } from '@/components/app/page-header'
import { Badge, EmptyState, Stat } from '@/components/ui/misc'
import { CopyText } from '@/components/studio/instructor-forms'
import { KycForm, PayoutAccountForm, PayoutRequestForm } from '@/components/studio/earnings-forms'

export const metadata: Metadata = { title: 'Affiliate program', robots: { index: false } }

export default async function AffiliatePage() {
  const user = await requireUser('/affiliate')
  const [code, stats, earnings, account] = await Promise.all([getOrCreateReferralCode(user.id), getAffiliateStats(user.id), getEarnings(user.id), getPayoutAccount(user.id)])
  const percent = env.affiliateCommissionBps / 100
  const minimum = env.payoutMinimumAmount
  const homeLink = `${SITE.url}/r/${code}`
  const courseExample = `${SITE.url}/r/${code}?to=/courses/your-course-slug`
  const plusLink = `${SITE.url}/r/${code}?to=/plus`

  let blocked: string | null = null
  if (user.kycStatus !== 'verified') blocked = 'Verify your identity first.'
  else if (!account) blocked = 'Add a payout account first.'
  else if (earnings.available < minimum) blocked = `You can request a payout once your available balance reaches ${formatMoney(minimum)}.`

  return (
    <div className="container-page pb-24">
      <PageHeader
        eyebrow="Affiliate program"
        title="Share courses, earn commission"
        description={`Earn ${percent}% of every course or ${'Grove Plus'} purchase made within ${REFERRAL_COOKIE_DAYS} days of someone clicking your link. Commission comes out of Grove’s share — instructors are paid in full.`}
      />

      <section aria-label="Affiliate stats" className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Referred sales" value={stats.sales.toLocaleString()} />
        <Stat label="Commission earned" value={formatMoney(stats.earned)} />
        <Stat label="Available to withdraw" value={formatMoney(earnings.available)} hint="Includes any teaching earnings" />
        <Stat label="Your code" value={<span className="font-mono">{code}</span>} />
      </section>

      <section aria-labelledby="links-h" className="mt-14">
        <h2 id="links-h" className="display text-2xl">Your links</h2>
        <ul className="mt-6 divide-y divide-current/10 border-y hairline">
          {[
            ['Homepage', homeLink],
            ['Grove Plus', plusLink],
            ['Any course (swap in the course address)', courseExample],
          ].map(([label, url]) => (
            <li key={label} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium">{label}</p>
                <p className="break-all font-mono text-xs text-mute">{url}</p>
              </div>
              <CopyText text={url} />
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-mute">Tip: open any course page and copy its address after <span className="font-mono">/courses/</span> into the <span className="font-mono">to=</span> part. The last link a buyer clicked gets the commission; you can’t earn on your own purchases.</p>
      </section>

      <section aria-labelledby="recent-h" className="mt-14">
        <h2 id="recent-h" className="display text-2xl">Recent commission</h2>
        {stats.recent.length === 0 ? (
          <EmptyState className="mt-6" title="No referred sales yet">Share your links on social media, your blog or with your community.</EmptyState>
        ) : (
          <ul className="mt-6 divide-y divide-current/10 border-y hairline text-sm">
            {stats.recent.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-4 py-3">
                <span className="tabular">{r.createdAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <span className="text-mute">{r.kind === 'subscription' ? 'Grove Plus' : 'Course purchase'}</span>
                <span className="flex items-center gap-3">
                  {r.status === 'refunded' && <Badge tone="danger">Refunded</Badge>}
                  <span className={`tabular ${r.status === 'refunded' ? 'text-mute line-through' : ''}`}>{formatMoney(r.amount)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-16 grid gap-14 lg:grid-cols-2">
        <section aria-labelledby="request-h">
          <h2 id="request-h" className="display text-2xl">Withdraw</h2>
          <div className="mt-6">
            <PayoutRequestForm available={earnings.available} minimum={minimum} blocked={blocked} />
          </div>
        </section>
        <section aria-labelledby="identity-h">
          <h2 id="identity-h" className="display text-2xl">Identity</h2>
          <div className="mt-6">
            {user.kycStatus === 'verified' ? (
              <p className="text-sm text-mute">Your identity is verified.</p>
            ) : user.kycStatus === 'pending' ? (
              <p className="text-sm text-mute">A Grove admin is checking your details.</p>
            ) : (
              <KycForm idTypes={[...ID_TYPES]} />
            )}
          </div>
        </section>
        <section aria-labelledby="account-h" className="lg:col-span-2">
          <h2 id="account-h" className="display text-2xl">Payout account</h2>
          <div className="mt-6 max-w-xl">
            <PayoutAccountForm bankLookup={isPaystackConfigured()} hasAccount={Boolean(account)} />
          </div>
        </section>
      </div>
    </div>
  )
}
