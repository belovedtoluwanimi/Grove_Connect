import { requireRole } from '@/lib/auth/session'
import { getEarnings, listAllPayouts } from '@/lib/services/payouts'
import type { PayoutDetails } from '@/lib/db/schema'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { DataTable, formatDate } from '@/components/admin/table'
import { PayoutActions } from '@/components/admin/forms'
import { formatMoney } from '@/lib/money'

const TABS = {
  pending: ['pending'],
  processing: ['processing'],
  completed: ['paid', 'failed', 'cancelled'],
} as const

function Details({ method, details }: { method: string; details: PayoutDetails }) {
  if (method === 'bank')
    return (
      <div>
        <p>{details.bankName}</p>
        <p className="font-mono text-xs tabular">{details.accountNumber}</p>
        <p className="text-xs text-mute">{details.accountName}</p>
      </div>
    )
  if (method === 'paypal') return <p>PayPal · {details.paypalEmail}</p>
  return (
    <div>
      <p>{details.walletNetwork}</p>
      <p className="break-all font-mono text-xs">{details.walletAddress}</p>
    </div>
  )
}

export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole(['admin'], '/admin/payouts')
  const { tab: rawTab } = await searchParams
  const tab = (rawTab && rawTab in TABS ? rawTab : 'pending') as keyof typeof TABS
  const rows = await listAllPayouts([...TABS[tab]])
  const tutorIds = [...new Set(rows.map((r) => r.payout.userId))]
  const balances = new Map(await Promise.all(tutorIds.map(async (id) => [id, await getEarnings(id)] as const)))
  return (
    <>
      <PageHeader title="Payouts" description="Send money manually, then record the result here. Failed and cancelled payouts return to the tutor’s balance." />
      <div className="mt-6">
        <SubNav
          label="Payout status"
          current={`/admin/payouts?tab=${tab}`}
          items={[
            { href: '/admin/payouts?tab=pending', label: 'Pending' },
            { href: '/admin/payouts?tab=processing', label: 'Processing' },
            { href: '/admin/payouts?tab=completed', label: 'Completed' },
          ]}
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState className="mt-8" title={`No ${tab} payouts`} />
      ) : (
        <DataTable
          caption={`${tab} payouts`}
          columns={['Tutor', 'Amount', 'Send to', 'Balance context', tab === 'completed' ? 'Outcome' : 'Actions']}
          rows={rows.map(({ payout, name, email }) => {
            const b = balances.get(payout.userId)
            return {
              key: payout.id,
              cells: [
                <div key="t">
                  <p>{name}</p>
                  <p className="text-xs text-mute">{email}</p>
                  <p className="text-xs text-mute">Requested {formatDate(payout.createdAt, true)}</p>
                </div>,
                <span key="a" className="display text-lg tabular">{formatMoney(payout.amount, payout.currency)}</span>,
                <Details key="d" method={payout.method} details={payout.details} />,
                b ? (
                  <dl key="b" className="grid grid-cols-[auto_1fr] gap-x-3 text-xs tabular">
                    <dt className="text-mute">Earned</dt><dd>{formatMoney(b.netEarnings)}</dd>
                    <dt className="text-mute">Paid out</dt><dd>{formatMoney(b.paidOut)}</dd>
                    <dt className="text-mute">In flight</dt><dd>{formatMoney(b.inFlight)}</dd>
                    <dt className="text-mute">Available</dt><dd>{formatMoney(b.available)}</dd>
                  </dl>
                ) : '—',
                tab === 'completed' ? (
                  <div key="o" className="space-y-1">
                    <Badge tone={payout.status === 'paid' ? 'grove' : 'danger'}>{payout.status}</Badge>
                    <p className="text-xs text-mute">{formatDate(payout.processedAt, true)}</p>
                    {payout.note && <p className="text-xs">{payout.note}</p>}
                  </div>
                ) : (
                  <PayoutActions key="x" payoutId={payout.id} status={payout.status} />
                ),
              ],
            }
          })}
        />
      )}
    </>
  )
}
