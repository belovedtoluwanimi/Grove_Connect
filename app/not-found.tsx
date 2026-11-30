import Link from 'next/link'
import { Wordmark } from '@/components/site/logo'

export default function NotFound() {
  return (
    <main id="main" className="container-page flex min-h-dvh flex-col py-8">
      <Link href="/" aria-label="Grove Connect home"><Wordmark /></Link>
      <div className="flex flex-1 flex-col justify-center py-20">
        <p className="eyebrow text-grove-300">404</p>
        <h1 className="display mt-6 text-display-lg">This page wandered off.</h1>
        <p className="mt-6 max-w-md text-lg text-mute">The link may be old, or the course may no longer be available.</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/" className="inline-flex h-11 items-center bg-paper px-5 text-sm font-medium text-ink">Go home</Link>
          <Link href="/courses" className="inline-flex h-11 items-center border border-current/25 px-5 text-sm">Browse courses</Link>
        </div>
      </div>
    </main>
  )
}
