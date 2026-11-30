'use client'

import { Printer } from 'lucide-react'

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 border border-current/25 px-4 text-sm hover:border-current/60">
      <Printer aria-hidden className="size-4" /> Print or save as PDF
    </button>
  )
}
