import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Responsive data list: a real table from md up, stacked label/value cards below.
 * Each row supplies cells in the same order as `columns`.
 */
export function DataTable({ columns, rows, caption }: { columns: string[]; rows: { key: string; cells: ReactNode[] }[]; caption: string }) {
  return (
    <div className="mt-6">
      <table className="hidden w-full border-collapse text-sm md:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b hairline text-left">
            {columns.map((c) => (
              <th key={c} scope="col" className="eyebrow py-3 pr-4 font-normal text-mute">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b hairline align-top">
              {row.cells.map((cell, i) => (
                <td key={i} className="py-4 pr-4">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-current/10 border-y hairline md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={row.key} className="space-y-2 py-4 text-sm">
            {row.cells.map((cell, i) => (
              <div key={i} className={cn('grid grid-cols-[7rem_1fr] gap-3')}>
                <span className="eyebrow pt-0.5 text-[0.65rem] text-mute">{columns[i]}</span>
                <div className="min-w-0 break-words">{cell}</div>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function formatDate(value: Date | string | null | undefined, withTime = false) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-NG', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
}
