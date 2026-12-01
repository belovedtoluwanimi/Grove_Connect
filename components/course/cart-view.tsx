'use client'

import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { Loader2, Lock, Tag, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { getCartCourses, checkCouponAction, checkoutAction, type CartCourse } from '@/app/actions/commerce'
import { useCart, useCoupons } from '@/lib/use-cart'
import { addCoupon, clearCart, removeCoupon, removeFromCart } from '@/lib/cart'
import { formatMoney, formatPrice } from '@/lib/money'
import { buttonClass, ButtonLink } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { CourseThumb } from './course-card'

export function CartView({ signedIn }: { signedIn: boolean }) {
  const ids = useCart()
  const coupons = useCoupons()
  const router = useRouter()
  const [courses, setCourses] = useState<CartCourse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const key = ids.join(',')
  const couponKey = coupons.join(',')

  useEffect(() => {
    let cancelled = false
    getCartCourses(key ? key.split(',') : [], couponKey ? couponKey.split(',') : []).then((rows) => {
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
  }, [key, couponKey])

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
  const listTotal = items.reduce((sum, c) => sum + c.listAmount, 0)
  const appliedCodes = new Set(items.map((i) => i.couponCode).filter(Boolean))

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
      const result = await checkoutAction(items.map((i) => i.id), coupons)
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
            <div className="shrink-0 text-right">
              <p className="font-medium tabular">{formatPrice(c.priceAmount, c.currency)}</p>
              {c.percentOff > 0 && c.priceAmount < c.listAmount && (
                <>
                  <s className="block text-xs text-mute tabular">{formatPrice(c.listAmount, c.currency)}</s>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs text-sun-400"><Tag aria-hidden className="size-3" />{c.percentOff}% off</span>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      <aside className="lg:col-span-4">
        <div className="border hairline bg-coal p-6">
          <p className="eyebrow text-mute">Total</p>
          <p className="display mt-2 text-4xl tabular">{formatMoney(total, items[0]?.currency)}</p>
          {listTotal > total && (
            <p className="mt-1 text-sm text-mute">
              <s className="tabular">{formatMoney(listTotal, items[0]?.currency)}</s> <span className="text-sun-400">· you save {formatMoney(listTotal - total, items[0]?.currency)}</span>
            </p>
          )}
          <p className="mt-2 text-xs text-mute">Prices are confirmed on our server at checkout.</p>
          <CouponForm courseIds={items.map((i) => i.id)} codes={coupons} applied={appliedCodes} />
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

function CouponForm({ courseIds, codes, applied }: { courseIds: string[]; codes: string[]; applied: Set<string | null> }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function apply(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await checkCouponAction(courseIds, code)
      if (!result.ok) return setError(result.error)
      addCoupon(result.data!.code)
      setCode('')
    })
  }

  return (
    <div className="mt-6 border-t hairline pt-5">
      {codes.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {codes.map((c) => (
            <li key={c} className="inline-flex items-center gap-1.5 border border-current/20 px-2 py-1 text-xs">
              <Tag aria-hidden className="size-3" />
              <span className="font-semibold">{c}</span>
              <span className="text-mute">{applied.has(c) ? 'applied' : 'not applicable'}</span>
              <button type="button" onClick={() => removeCoupon(c)} aria-label={`Remove coupon ${c}`} className="text-mute hover:text-paper">
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={apply} className="flex gap-2">
        <label htmlFor="cart-coupon" className="sr-only">Coupon code</label>
        <input id="cart-coupon" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" autoComplete="off" className="h-10 min-w-0 flex-1 border border-current/20 bg-ink px-3 text-sm uppercase tracking-wide" />
        <button type="submit" disabled={pending || code.trim().length < 4} className={buttonClass('outline', 'sm', 'h-10')}>
          {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : 'Apply'}
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-danger-400" role="alert">{error}</p>}
    </div>
  )
}
