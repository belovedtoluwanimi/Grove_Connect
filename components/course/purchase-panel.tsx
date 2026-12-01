'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Check, Gift, Heart, Loader2, Sparkles, Tag, X } from 'lucide-react'
import { checkCouponAction, checkoutAction, enrollWithPlanAction, toggleWishlistAction } from '@/app/actions/commerce'
import { addCoupon, addToCart } from '@/lib/cart'
import { useCart } from '@/lib/use-cart'
import { formatPrice } from '@/lib/money'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { cn } from '@/lib/cn'

export type PanelPrice = { amount: number; listAmount: number; percentOff: number; couponCode: string | null; currency: string }

type Props = {
  courseId: string
  slug: string
  price: PanelPrice
  access: 'owner' | 'enrolled' | 'none'
  signedIn: boolean
  inSubscription: boolean
  hasPlan: boolean
  wishlisted: boolean
}

/** Shared buy logic for the side panel and the mobile bar. */
function useBuy({ courseId, slug, price, signedIn }: Pick<Props, 'courseId' | 'slug' | 'price' | 'signedIn'>) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const codes = price.couponCode ? [price.couponCode] : []

  function buy() {
    setError(null)
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/courses/${slug}${price.couponCode ? `?couponCode=${encodeURIComponent(price.couponCode)}` : ''}`)}`)
      return
    }
    startTransition(async () => {
      const result = await checkoutAction([courseId], codes)
      if (!result.ok) return setError(result.error)
      if (result.data?.url) window.location.assign(result.data.url)
      else router.push(`/learn/${slug}`)
    })
  }

  function addToCartWithCoupon() {
    if (price.couponCode) addCoupon(price.couponCode)
    addToCart(courseId)
  }

  return { buy, addToCartWithCoupon, pending, error }
}

function PriceLine({ price, large = true }: { price: PanelPrice; large?: boolean }) {
  const discounted = price.percentOff > 0 && price.amount < price.listAmount
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <p className={cn('display tabular', large ? 'text-4xl' : 'text-2xl')}>{formatPrice(price.amount, price.currency)}</p>
      {discounted && (
        <>
          <s className="text-mute tabular">{formatPrice(price.listAmount, price.currency)}</s>
          <span className="text-sm font-semibold text-sun-400">{price.percentOff}% off</span>
        </>
      )}
    </div>
  )
}

export function PurchasePanel({ courseId, slug, price, access, signedIn, inSubscription, hasPlan, wishlisted }: Props) {
  const router = useRouter()
  const cart = useCart()
  const inCart = cart.includes(courseId)
  const { buy, addToCartWithCoupon, pending, error } = useBuy({ courseId, slug, price, signedIn })
  const [planPending, startPlan] = useTransition()
  const [planError, setPlanError] = useState<string | null>(null)
  const isFree = price.listAmount === 0

  if (access !== 'none') {
    return (
      <div className="space-y-3">
        <Link href={`/learn/${slug}`} className={buttonClass('primary', 'lg', 'w-full')}>
          {access === 'owner' ? 'Open course player' : 'Continue learning'}
        </Link>
        {access === 'owner' && (
          <Link href={`/studio/courses/${courseId}/edit`} className={buttonClass('outline', 'md', 'w-full')}>
            Edit in studio
          </Link>
        )}
        {access === 'enrolled' && !isFree && (
          <Link href={`/gift?course=${encodeURIComponent(slug)}`} className={buttonClass('ghost', 'sm', 'w-full')}>
            <Gift aria-hidden className="size-4" /> Gift this course to someone
          </Link>
        )}
      </div>
    )
  }

  function startWithPlan() {
    setPlanError(null)
    startPlan(async () => {
      const result = await enrollWithPlanAction(courseId)
      if (!result.ok) return setPlanError(result.error)
      router.push(`/learn/${result.data?.slug ?? slug}`)
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <PriceLine price={price} />
        <WishlistButton courseId={courseId} initial={wishlisted} signedIn={signedIn} slug={slug} />
      </div>
      {price.couponCode && price.percentOff > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-grove-300">
          <Tag aria-hidden className="size-3.5" /> <span className="font-semibold">{price.couponCode}</span> applied
        </p>
      )}

      {inSubscription && hasPlan ? (
        <>
          <button type="button" onClick={startWithPlan} disabled={planPending} className={buttonClass('primary', 'lg', 'w-full')}>
            {planPending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Sparkles aria-hidden className="size-4" />}
            Start learning with Plus
          </button>
          {planError && <Notice tone="error">{planError}</Notice>}
        </>
      ) : (
        <button type="button" onClick={buy} disabled={pending} className={buttonClass('primary', 'lg', 'w-full')}>
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {price.amount === 0 ? 'Enrol for free' : 'Buy now'}
        </button>
      )}

      {!isFree &&
        (inCart ? (
          <Link href="/cart" className={buttonClass('outline', 'md', 'w-full')}>
            <Check aria-hidden className="size-4" /> In your cart — view cart
          </Link>
        ) : (
          <button type="button" onClick={addToCartWithCoupon} className={buttonClass('outline', 'md', 'w-full')}>
            Add to cart
          </button>
        ))}
      {error && <Notice tone="error">{error}</Notice>}

      {inSubscription && !hasPlan && (
        <Link href="/plus" className="flex items-center gap-2 border border-grove-400/30 bg-grove-500/10 px-3 py-2.5 text-sm hover:border-grove-400/60">
          <Sparkles aria-hidden className="size-4 shrink-0 text-grove-300" />
          <span>Included in <strong>Grove Plus</strong> — learn this and more for one monthly price.</span>
        </Link>
      )}

      {!isFree && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          <Link href={`/gift?course=${encodeURIComponent(slug)}${price.couponCode ? `&couponCode=${encodeURIComponent(price.couponCode)}` : ''}`} className="inline-flex items-center gap-1.5 text-paper/80 underline-offset-4 hover:text-paper hover:underline">
            <Gift aria-hidden className="size-4" /> Buy as a gift
          </Link>
          <CouponBox courseId={courseId} current={price.couponCode} />
        </div>
      )}
      {!isFree && <p className="text-xs text-mute">Secure payment by Paystack — card, bank transfer or USSD.</p>}
    </div>
  )
}

function CouponBox({ courseId, current }: { courseId: string; current: string | null }) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function apply(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await checkCouponAction([courseId], code)
      if (!result.ok) return setError(result.error)
      addCoupon(result.data!.code)
      router.replace(`${pathname}?couponCode=${encodeURIComponent(result.data!.code)}`, { scroll: false })
      setOpen(false)
      setCode('')
    })
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-paper/80 underline-offset-4 hover:text-paper hover:underline">
        <Tag aria-hidden className="size-4" /> {current ? 'Change coupon' : 'Apply coupon'}
      </button>
    )
  }
  return (
    <form onSubmit={apply} className="w-full space-y-2">
      <div className="flex gap-2">
        <label htmlFor="coupon-code" className="sr-only">Coupon code</label>
        <input id="coupon-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter coupon" autoComplete="off" className="h-10 min-w-0 flex-1 border border-current/20 bg-ink px-3 text-sm uppercase tracking-wide" />
        <button type="submit" disabled={pending || code.trim().length < 4} className={buttonClass('solid', 'sm', 'h-10')}>
          {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : 'Apply'}
        </button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Cancel" className="px-1 text-mute hover:text-paper">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {error && <p className="text-xs text-danger-400" role="alert">{error}</p>}
    </form>
  )
}

export function WishlistButton({ courseId, initial, signedIn, slug, className }: { courseId: string; initial: boolean; signedIn: boolean; slug: string; className?: string }) {
  const [saved, setSaved] = useState(initial)
  const [pending, startTransition] = useTransition()
  const label = saved ? 'Remove from wishlist' : 'Add to wishlist'
  const cls = cn('inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-current/20 transition-colors hover:border-current/50', className)
  if (!signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(`/courses/${slug}`)}`} aria-label={label} title={label} className={cls}>
        <Heart aria-hidden className="size-5" />
      </Link>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setSaved((v) => !v)
          const result = await toggleWishlistAction(courseId)
          if (result.ok) setSaved(result.data!.saved)
          else setSaved((v) => !v)
        })
      }
      className={cls}
    >
      <Heart aria-hidden className={cn('size-5 transition-colors', saved && 'fill-flame-400 text-flame-400')} />
    </button>
  )
}

/** Fixed bottom bar on small screens so the price and buy button are always in reach. */
export function MobileBuyBar(props: Pick<Props, 'courseId' | 'slug' | 'price' | 'signedIn'> & { title: string }) {
  const cart = useCart()
  const inCart = cart.includes(props.courseId)
  const { buy, addToCartWithCoupon, pending, error } = useBuy(props)
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t hairline bg-ink/95 px-4 py-3 backdrop-blur lg:hidden">
      {error && <p className="mb-2 text-xs text-danger-400" role="alert">{error}</p>}
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-mute">{props.title}</p>
          <PriceLine price={props.price} large={false} />
        </div>
        {props.price.listAmount > 0 && !inCart && (
          <button type="button" onClick={addToCartWithCoupon} className={buttonClass('outline', 'sm', 'h-11')}>
            Add to cart
          </button>
        )}
        <button type="button" onClick={buy} disabled={pending} className={buttonClass('primary', 'sm', 'h-11 px-5')}>
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {props.price.amount === 0 ? 'Enrol' : 'Buy now'}
        </button>
      </div>
    </div>
  )
}
