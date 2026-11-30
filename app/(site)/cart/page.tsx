import type { Metadata } from 'next'
import { getCurrentUser } from '@/lib/auth/session'
import { CartView } from '@/components/course/cart-view'

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } }

export default async function CartPage() {
  const user = await getCurrentUser()
  return (
    <div className="container-page py-12 md:py-16">
      <h1 className="display text-5xl">Your cart</h1>
      <CartView signedIn={Boolean(user)} />
    </div>
  )
}
