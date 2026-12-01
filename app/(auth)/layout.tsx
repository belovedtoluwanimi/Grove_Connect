import Link from 'next/link'
import { Wordmark } from '@/components/site/logo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r hairline bg-coal p-12 lg:flex">
        <Link href="/" aria-label="Grove Connect home">
          <Wordmark />
        </Link>
        <div>
          <p className="eyebrow text-grove-300">Online courses</p>
          <p className="display mt-6 text-display-md max-w-md">Skills you can use on Monday morning.</p>
          <p className="mt-6 max-w-sm leading-relaxed text-mute">Practical courses in video, design, code and the business of creating — taught by people who do the work, priced in naira.</p>
        </div>
        <p className="text-xs text-mute">Preview free · Lifetime access · Verifiable certificates</p>
      </aside>
      <main id="main" className="flex flex-col px-4 py-8 sm:px-8">
        <Link href="/" aria-label="Grove Connect home" className="lg:hidden">
          <Wordmark />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
      </main>
    </div>
  )
}
