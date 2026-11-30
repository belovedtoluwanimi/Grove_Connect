'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { checkoutAction } from '@/app/actions/commerce'
import { addToCart } from '@/lib/cart'
import { useCart } from '@/lib/use-cart'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

type Props = {
  courseId: string
  slug: string
  priceLabel: string
  isFree: boolean
  access: 'owner' | 'enrolled' | 'none'
  signedIn: boolean
}

export function PurchasePanel({ courseId, slug, priceLabel, isFree, access, signedIn }: Props) {
  const router = useRouter()
  const cart = useCart()
  const inCart = cart.includes(courseId)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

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
      </div>
    )
  }

  function buy() {
    setError(null)
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/courses/${slug}`)}`)
      return
    }
    startTransition(async () => {
      const result = await checkoutAction([courseId])
      if (!result.ok) return setError(result.error)
      if (result.data?.url) window.location.assign(result.data.url)
      else router.push(`/learn/${slug}`)
    })
  }

  return (
    <div className="space-y-3">
      <p className="display text-4xl tabular">{priceLabel}</p>
      <button type="button" onClick={buy} disabled={pending} className={buttonClass('primary', 'lg', 'w-full')}>
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {isFree ? 'Enrol for free' : 'Buy now'}
      </button>
      {!isFree &&
        (inCart ? (
          <Link href="/cart" className={buttonClass('outline', 'md', 'w-full')}>
            <Check aria-hidden className="size-4" /> In your cart — view cart
          </Link>
        ) : (
          <button type="button" onClick={() => addToCart(courseId)} className={buttonClass('outline', 'md', 'w-full')}>
            Add to cart
          </button>
        ))}
      {error && <Notice tone="error">{error}</Notice>}
      {!isFree && <p className="text-xs text-mute">Secure payment by Paystack — card, bank transfer or USSD.</p>}
    </div>
  )
}
