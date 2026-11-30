'use client'

import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { Loader2, Lock, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { getCartCourses, checkoutAction, type CartCourse } from '@/app/actions/commerce'
import { useCart } from '@/lib/use-cart'
import { clearCart, removeFromCart } from '@/lib/cart'
import { formatMoney, formatPrice } from '@/lib/money'
import { buttonClass, ButtonLink } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { CourseThumb } from './course-card'

export function CartView({ signedIn }: { signedIn: boolean }) {
  const ids = useCart()
  const router = useRouter()
  const [courses, setCourses] = useState<CartCourse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const key = ids.join(',')

  useEffect(() => {
    let cancelled = false
    getCartCourses(key ? key.split(',') : []).then((rows) => {
      if (cancelled) return
      setCourses(rows)
      // Drop anything that's no longer for sale or already owned.
      const keep = new Set(rows.filter((r) => !r.owned).map((r) => r.id))
      const stale = (key ? key.split(',') : []).filter((id) => !keep.has(id))
      if (stale.length) clearCart(stale)
    })
    return () => {
      cancelled = true
    }
  }, [key])

  if (courses === null) {
    return (
      <div className="mt-10 space-y-4" aria-busy="true" aria-label="Loading your cart">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  }

  const items = courses.filter((c) => !c.owned && ids.includes(c.id))
  const total = items.reduce((sum, c) => sum + c.priceAmount, 0)

  if (items.length === 0) {
    return (
      <EmptyState className="mt-10" title="Your cart is empty" action={<ButtonLink href="/courses">Browse courses</ButtonLink>}>
        Courses you add will wait here until you’re ready to check out.
      </EmptyState>
    )
  }

  function checkout() {
    setError(null)
    startTransition(async () => {
      const result = await checkoutAction(items.map((i) => i.id))
      if (!result.ok) return setError(result.error)
      if (result.data?.url) window.location.assign(result.data.url)
      else {
        clearCart(items.map((i) => i.id))
        router.push('/dashboard?enrolled=1')
      }
    })
  }

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-12">
      <ul className="divide-y divide-current/10 border-y hairline lg:col-span-8">
        {items.map((c) => (
          <li key={c.id} className="flex gap-4 py-5">
            <CourseThumb src={c.thumbnailUrl} title={c.title} className="w-28 shrink-0 sm:w-40" sizes="160px" />
            <div className="min-w-0 flex-1">
              <Link href={`/courses/${c.slug}`} className="display text-lg leading-tight hover:text-grove-300">{c.title}</Link>
              <p className="mt-1 text-sm text-mute">{c.instructorName}</p>
              <button type="button" onClick={() => removeFromCart(c.id)} className="mt-3 inline-flex items-center gap-1 text-xs text-mute hover:text-paper">
                <X aria-hidden className="size-3.5" /> Remove<span className="sr-only"> {c.title}</span>
              </button>
            </div>
            <p className="shrink-0 font-medium tabular">{formatPrice(c.priceAmount, c.currency)}</p>
          </li>
        ))}
      </ul>
      <aside className="lg:col-span-4">
        <div className="border hairline bg-coal p-6">
          <p className="eyebrow text-mute">Total</p>
          <p className="display mt-2 text-4xl tabular">{formatMoney(total, items[0]?.currency)}</p>
          <p className="mt-2 text-xs text-mute">Prices are confirmed on our server at checkout.</p>
          {error && <Notice tone="error" className="mt-4">{error}</Notice>}
          {signedIn ? (
            <button type="button" onClick={checkout} disabled={pending} className={buttonClass('primary', 'lg', 'mt-6 w-full')}>
              {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Lock aria-hidden className="size-4" />}
              {total === 0 ? 'Enrol now' : 'Checkout securely'}
            </button>
          ) : (
            <Link href="/login?next=/cart" className={buttonClass('primary', 'lg', 'mt-6 w-full')}>Sign in to check out</Link>
          )}
          <p className="mt-4 text-xs leading-relaxed text-mute">You’ll be redirected to Paystack to pay by card, bank transfer or USSD. Grove never sees your card details.</p>
        </div>
      </aside>
    </div>
  )
}
