'use client'

import { useSyncExternalStore } from 'react'
import { readCart, readCoupons, subscribeCart } from './cart'

let cache: { key: string; value: string[] } = { key: '', value: [] }

function snapshot(): string[] {
  const value = readCart()
  const key = value.join(',')
  if (key !== cache.key) cache = { key, value }
  return cache.value
}

const empty: string[] = []

export function useCart(): string[] {
  return useSyncExternalStore(subscribeCart, snapshot, () => empty)
}

let couponCache: { key: string; value: string[] } = { key: '', value: [] }

function couponSnapshot(): string[] {
  const value = readCoupons()
  const key = value.join(',')
  if (key !== couponCache.key) couponCache = { key, value }
  return couponCache.value
}

/** Coupon codes the shopper has entered (validated on the server at checkout). */
export function useCoupons(): string[] {
  return useSyncExternalStore(subscribeCart, couponSnapshot, () => empty)
}
