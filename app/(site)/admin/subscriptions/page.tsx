import { requireRole } from '@/lib/auth/session'
import { listDistributions, subscriptionEngagement, subscriptionPool, subscriptionStats } from '@/lib/services/subscriptions'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { PageHeader } from '@/components/app/page-header'
import { EmptyState, Stat } from '@/components/ui/misc'
import { DistributeForm } from '@/components/plus/plus-forms'

export const metadata = { title: 'Grove Plus' }

function lastMonth() {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7)
}

export default async function AdminSubscriptionsPage() {
  await requireRole(['admin'], '/admin/subscriptions')
  const month = lastMonth()
  const [stats, history, pool, engagement] = await Promise.all([subscriptionStats(), listDistributions(), subscriptionPool(month), subscriptionEngagement(month)])
  const distributed = history.some((h) => h.month === month)
  const lessons = engagement.reduce((n, e) => n + e.lessons, 0)
  const prices = env.plusPrices

  return (
    <>
      <PageHeader
        title="Grove Plus"
        description={`Subscribers pay ${formatMoney(prices.monthly)}/month, ${formatMoney(prices.annual)}/year, or ${formatMoney(prices.teamSeat)} per team seat. After Grove’s ${env.platformFeeBps / 100}% fee, the rest is shared each month between instructors in proportion to lessons completed in their Plus courses.`}
      />
      <section aria-label="Subscribers" className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Personal plans" value={stats.personal.toLocaleString()} />
        <Stat label="Team plans" value={stats.teams.toLocaleString()} />
        <Stat label="Team seats" value={stats.seats.toLocaleString()} />
        <Stat label={`Pool for ${month}`} value={formatMoney(pool)} hint={`${lessons.toLocaleString()} lessons · ${engagement.length} instructor${engagement.length === 1 ? '' : 's'}`} />
      </section>

      <section aria-labelledby="distribute-h" className="mt-14">
        <h2 id="distribute-h" className="display text-2xl">Pay instructors</h2>
        <p className="mt-3 max-w-2xl text-sm text-mute">
          Run this once a month has ended. Annual plans count one-twelfth in each month they cover. Each instructor’s share is added to their available balance and they’re notified.
          {distributed ? ` ${month} has already been distributed.` : ''}
        </p>
        <div className="mt-6">
          <DistributeForm defaultMonth={month} />
        </div>
      </section>

      <section aria-labelledby="history-h" className="mt-14">
        <h2 id="history-h" className="display text-2xl">History</h2>
        {history.length === 0 ? (
          <EmptyState className="mt-6" title="No distributions yet">Months you distribute will be listed here.</EmptyState>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead>
                <tr className="eyebrow border-b hairline text-[0.68rem] text-mute">
                  <th scope="col" className="py-3 pr-4 font-normal">Month</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Paid to instructors</th>
                  <th scope="col" className="py-3 pl-4 text-right font-normal">Instructors</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.month} className="border-b hairline">
                    <td className="py-3 pr-4 tabular">{h.month}</td>
                    <td className="px-4 py-3 text-right tabular">{formatMoney(h.total)}</td>
                    <td className="py-3 pl-4 text-right tabular">{h.instructors}</td>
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
