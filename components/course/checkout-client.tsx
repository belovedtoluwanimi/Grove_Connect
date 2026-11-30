'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { clearCart } from '@/lib/cart'

export function ClearPurchased({ ids }: { ids: string[] }) {
  useEffect(() => clearCart(ids), [ids])
  return null
}

/** Polls the server-rendered status a few times while Paystack confirms. */
export function AutoRefresh({ intervalMs = 4000, maxTries = 8 }: { intervalMs?: number; maxTries?: number }) {
  const router = useRouter()
  useEffect(() => {
    let tries = 0
    const id = setInterval(() => {
      tries++
      if (tries > maxTries) return clearInterval(id)
      router.refresh()
    }, intervalMs)
    return () => clearInterval(id)
  }, [router, intervalMs, maxTries])
  return null
}
