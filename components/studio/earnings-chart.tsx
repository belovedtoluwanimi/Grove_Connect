import { formatMoney } from '@/lib/money'

function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-NG', { month: 'short', timeZone: 'UTC' })
}

/** Simple bar chart of monthly net earnings with an equivalent table for screen readers. */
export function EarningsChart({ data }: { data: { month: string; amount: number }[] }) {
  const max = Math.max(...data.map((d) => d.amount), 1)
  const total = data.reduce((s, d) => s + d.amount, 0)
  return (
    <figure>
      <div aria-hidden className="flex h-44 items-end gap-2 border-b hairline sm:gap-4">
        {data.map((d) => (
          <div key={d.month} className="flex h-full flex-1 flex-col justify-end">
            <span className="mb-1 truncate text-center text-[0.65rem] text-mute tabular">{d.amount ? formatMoney(d.amount) : ''}</span>
            <div className={d.amount ? 'bg-grove-500' : 'bg-coal-3'} style={{ height: `${Math.max(d.amount ? 4 : 1, (d.amount / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <span key={d.month} className="eyebrow flex-1 text-center text-[0.65rem] text-mute">
            {monthLabel(d.month)}
          </span>
        ))}
      </div>
      <figcaption className="mt-3 text-xs text-mute">{total ? `Net earnings over the last ${data.length} months: ${formatMoney(total)}` : 'No sales in the last six months yet.'}</figcaption>
      <table className="sr-only">
        <caption>Net earnings by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Net earnings</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{d.month}</td>
              <td>{formatMoney(d.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
