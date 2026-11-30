import { requireRole } from '@/lib/auth/session'
import { listOrdersForAdmin } from '@/lib/services/admin'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { DataTable, formatDate } from '@/components/admin/table'
import { formatMoney } from '@/lib/money'
import { RecheckOrderButton } from '@/components/admin/forms'

const STATUSES = ['', 'paid', 'pending', 'failed', 'refunded'] as const
const TONE = { paid: 'grove', pending: 'sun', failed: 'danger', refunded: 'neutral' } as const

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireRole(['admin'], '/admin/orders')
  const { status } = await searchParams
  const current = (STATUSES as readonly string[]).includes(status ?? '') ? (status ?? '') : ''
  const orders = await listOrdersForAdmin(current || undefined)
  return (
    <>
      <PageHeader title="Orders" description="The 200 most recent orders. Amounts are confirmed with Paystack before an order is marked paid." />
      <div className="mt-6">
        <SubNav label="Order status" current={current ? `/admin/orders?status=${current}` : '/admin/orders'} items={STATUSES.map((s) => ({ href: s ? `/admin/orders?status=${s}` : '/admin/orders', label: s ? s[0].toUpperCase() + s.slice(1) : 'All' }))} />
      </div>
      {orders.length === 0 ? (
        <EmptyState className="mt-8" title="No orders" />
      ) : (
        <DataTable
          caption="Orders"
          columns={['Reference', 'Buyer', 'Items', 'Total', 'Grove fee', 'Status', 'Paid']}
          rows={orders.map((o) => ({
            key: o.id,
            cells: [
              <span key="r" className="font-mono text-xs">{o.reference}</span>,
              <span key="b" className="break-all">{o.buyerEmail}</span>,
              <ul key="i" className="space-y-0.5 text-xs">{o.items.map((t, i) => <li key={i}>{t}</li>)}</ul>,
              <span key="t" className="tabular">{formatMoney(o.totalAmount, o.currency)}</span>,
              <span key="f" className="tabular text-mute">{formatMoney(o.platformFeeAmount, o.currency)}</span>,
              <div key="s">
                <Badge tone={TONE[o.status]}>{o.status}</Badge>
                {o.failureReason && <p className="mt-1 max-w-48 text-xs text-mute">{o.failureReason}</p>}
                {(o.status === 'pending' || o.status === 'failed') && <RecheckOrderButton reference={o.reference} />}
              </div>,
              <span key="p" className="text-xs tabular">{o.paidAt ? formatDate(o.paidAt, true) : `Created ${formatDate(o.createdAt)}`}</span>,
            ],
          }))}
        />
      )}
    </>
  )
}
