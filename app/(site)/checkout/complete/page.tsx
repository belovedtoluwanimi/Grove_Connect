import type { Metadata } from 'next'
import Link from 'next/link'
import { requireUser } from '@/lib/auth/session'
import { confirmPayment, getOrderForUser } from '@/lib/services/orders'
import { formatMoney } from '@/lib/money'
import { ButtonLink } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { ClearPurchased, AutoRefresh } from '@/components/course/checkout-client'

export const metadata: Metadata = { title: 'Payment status', robots: { index: false } }

export default async function CheckoutCompletePage({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const params = await searchParams
  const reference = params.reference ?? params.trxref ?? ''
  const user = await requireUser(`/checkout/complete?reference=${encodeURIComponent(reference)}`)
  let order = reference ? await getOrderForUser(user.id, reference) : null

  if (order && order.status === 'pending') {
    try {
      await confirmPayment(reference)
    } catch (error) {
      console.error('Payment verification failed', error instanceof Error ? error.message : error)
    }
    order = await getOrderForUser(user.id, reference)
  }

  return (
    <div className="container-page max-w-3xl py-16 md:py-24">
      {!order ? (
        <>
          <h1 className="display text-5xl">We couldn’t find that payment</h1>
          <p className="mt-4 text-mute">If you were charged, your access will appear in your dashboard as soon as Paystack confirms it. Contact us with your reference if it doesn’t.</p>
          <div className="mt-8 flex gap-3"><ButtonLink href="/dashboard">Go to my learning</ButtonLink><ButtonLink href="/contact" variant="outline">Contact support</ButtonLink></div>
        </>
      ) : order.status === 'paid' ? (
        <>
          <ClearPurchased ids={order.items.map((i) => i.courseId)} />
          <p className="eyebrow text-grove-300">Payment confirmed</p>
          <h1 className="display mt-4 text-5xl">You’re in.</h1>
          <p className="mt-4 text-mute">A receipt for {formatMoney(order.totalAmount, order.currency)} has been recorded under reference <span className="font-mono text-paper">{order.reference}</span>.</p>
          <ul className="mt-10 divide-y divide-current/10 border-y hairline">
            {order.items.map((item) => (
              <li key={item.courseId} className="flex items-center justify-between gap-4 py-4">
                <span>{item.title}</span>
                <Link href={`/learn/${item.slug}`} className="shrink-0 text-sm font-medium text-grove-300 underline underline-offset-4">Start learning</Link>
              </li>
            ))}
          </ul>
          <div className="mt-10"><ButtonLink href="/dashboard">Go to my learning</ButtonLink></div>
        </>
      ) : order.status === 'pending' ? (
        <>
          <AutoRefresh />
          <p className="eyebrow text-sun-400">Confirming</p>
          <h1 className="display mt-4 text-5xl">Confirming your payment…</h1>
          <p className="mt-4 text-mute" aria-live="polite">This usually takes a few seconds. This page refreshes automatically — you can also leave it; your courses will appear in your dashboard once Paystack confirms.</p>
        </>
      ) : (
        <>
          <h1 className="display text-5xl">Payment didn’t go through</h1>
          <Notice tone="error" className="mt-6">No money was taken for this order, or it will be reversed by your bank. Reference: <span className="font-mono">{order.reference}</span></Notice>
          <div className="mt-8 flex gap-3"><ButtonLink href="/cart">Try again</ButtonLink><ButtonLink href="/contact" variant="outline">Get help</ButtonLink></div>
        </>
      )}
    </div>
  )
}
