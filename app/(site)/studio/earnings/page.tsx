import { requireRole } from '@/lib/auth/session'
import { getEarnings, getPayoutAccount, listPayoutRequests, ID_TYPES } from '@/lib/services/payouts'
import { isPaystackConfigured } from '@/lib/services/paystack'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { PageHeader } from '@/components/app/page-header'
import { Badge, EmptyState, Stat } from '@/components/ui/misc'
import { KycForm, PayoutAccountForm, PayoutRequestForm } from '@/components/studio/earnings-forms'
import type { PayoutDetails } from '@/lib/db/schema'

export const metadata = { title: 'Earnings' }

function describeAccount(method: string, d: PayoutDetails) {
  if (method === 'bank') return `${d.accountName} · ${d.bankName} · ••••${d.accountNumber?.slice(-4)}`
  if (method === 'paypal') return `PayPal · ${d.paypalEmail}`
  return `${d.walletNetwork} · ${d.walletAddress?.slice(0, 6)}…${d.walletAddress?.slice(-4)}`
}

const PAYOUT_TONE = { pending: 'sun', processing: 'sun', paid: 'grove', failed: 'danger', cancelled: 'neutral' } as const

export default async function EarningsPage() {
  const user = await requireRole(['tutor'], '/studio/earnings')
  const [earnings, account, payouts] = await Promise.all([getEarnings(user.id), getPayoutAccount(user.id), listPayoutRequests(user.id)])
  const minimum = env.payoutMinimumAmount

  let blocked: string | null = null
  if (user.kycStatus !== 'verified') blocked = 'Verify your identity first.'
  else if (!account) blocked = 'Add a payout account first.'
  else if (earnings.available < minimum) blocked = `You can request a payout once your available balance reaches ${formatMoney(minimum)}.`

  return (
    <>
      <PageHeader eyebrow="Tutor studio" title="Earnings" description={`Calculated from confirmed sales after Grove’s ${env.platformFeeBps / 100}% fee, plus your Grove Plus and affiliate earnings. Payouts are reviewed and sent by the Grove team in naira.`} />

      <section aria-label="Balances" className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-5">
        <Stat label="Available" value={formatMoney(earnings.available)} />
        <Stat label="On its way" value={formatMoney(earnings.inFlight)} />
        <Stat label="Paid out" value={formatMoney(earnings.paidOut)} />
        <Stat label="Lifetime net" value={formatMoney(earnings.netEarnings)} hint={`${formatMoney(earnings.grossSales)} gross`} />
        <Stat label="Sales" value={earnings.salesCount.toLocaleString()} />
      </section>

      <section aria-label="Where your earnings come from" className="mt-8 grid gap-px border hairline bg-white/10 sm:grid-cols-3">
        {[
          ['Course sales', earnings.salesEarnings, 'Your share of every paid enrolment.'],
          ['Grove Plus', earnings.plusEarnings, 'Monthly share of the subscription pool, by lessons learners complete in your Plus courses.'],
          ['Affiliate', earnings.affiliateEarnings, 'Commission from sales through your referral links.'],
        ].map(([label, amount, hint]) => (
          <div key={label as string} className="bg-ink p-5">
            <p className="eyebrow text-[0.68rem] text-mute">{label}</p>
            <p className="display mt-2 text-2xl tabular">{formatMoney(amount as number)}</p>
            <p className="mt-2 text-xs leading-relaxed text-mute">{hint}</p>
          </div>
        ))}
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-2">
        <section id="request" aria-labelledby="request-h" className="scroll-mt-24">
          <h2 id="request-h" className="display text-2xl">Request a payout</h2>
          <div className="mt-6">
            <PayoutRequestForm available={earnings.available} minimum={minimum} blocked={blocked} />
          </div>
        </section>

        <section id="identity" aria-labelledby="identity-h" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <h2 id="identity-h" className="display text-2xl">Identity</h2>
            {user.kycStatus === 'verified' && <Badge tone="grove">Verified</Badge>}
            {user.kycStatus === 'pending' && <Badge tone="sun">In review</Badge>}
            {user.kycStatus === 'rejected' && <Badge tone="danger">Unsuccessful</Badge>}
          </div>
          <div className="mt-6">
            {user.kycStatus === 'verified' ? (
              <p className="text-sm text-mute">Your identity is verified. You can request payouts.</p>
            ) : user.kycStatus === 'pending' ? (
              <p className="text-sm text-mute">Thanks — a Grove admin is checking your details. We’ll notify you as soon as it’s done.</p>
            ) : (
              <>
                <p className="mb-6 text-sm text-mute">
                  {user.kycStatus === 'rejected' ? 'We couldn’t verify the details you sent. Check them and try again.' : 'Before we send money we confirm who you are. Only Grove admins can see these details.'}
                </p>
                <KycForm idTypes={[...ID_TYPES]} />
              </>
            )}
          </div>
        </section>

        <section id="payout-account" aria-labelledby="account-h" className="scroll-mt-24 lg:col-span-2">
          <h2 id="account-h" className="display text-2xl">Payout account</h2>
          {account && <p className="mt-3 text-sm">Currently: <span className="text-paper">{describeAccount(account.method, account.details)}</span></p>}
          <div className="mt-6 max-w-xl">
            <PayoutAccountForm bankLookup={isPaystackConfigured()} hasAccount={Boolean(account)} />
          </div>
        </section>
      </div>

      <section aria-labelledby="history-h" className="mt-16">
        <h2 id="history-h" className="display text-2xl">Payout history</h2>
        {payouts.length === 0 ? (
          <EmptyState className="mt-6" title="No payouts yet">Requests you make will appear here with their status.</EmptyState>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="eyebrow border-b hairline text-[0.68rem] text-mute">
                  <th scope="col" className="py-3 pr-4 font-normal">Requested</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Amount</th>
                  <th scope="col" className="px-4 py-3 font-normal">Method</th>
                  <th scope="col" className="px-4 py-3 font-normal">Status</th>
                  <th scope="col" className="py-3 pl-4 font-normal">Note</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id} className="border-b hairline">
                    <td className="py-3 pr-4 tabular">{p.createdAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-3 text-right tabular">{formatMoney(p.amount, p.currency)}</td>
                    <td className="px-4 py-3 capitalize">{p.method}</td>
                    <td className="px-4 py-3"><Badge tone={PAYOUT_TONE[p.status]}>{p.status}</Badge></td>
                    <td className="py-3 pl-4 text-mute">{p.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
