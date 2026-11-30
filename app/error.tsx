'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main id="main" className="container-page flex min-h-[70dvh] flex-col justify-center py-20">
      <p className="eyebrow text-danger-400">Something went wrong</p>
      <h1 className="display mt-6 text-display-md">We hit a snag loading this page.</h1>
      <p className="mt-4 max-w-md text-mute">Please try again. If it keeps happening, let us know{error.digest ? ` and quote reference ${error.digest}` : ''}.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="inline-flex h-11 items-center bg-paper px-5 text-sm font-medium text-ink">Try again</button>
        <Link href="/contact" className="inline-flex h-11 items-center border border-current/25 px-5 text-sm">Contact support</Link>
      </div>
    </main>
  )
}
