'use client'

import { useSyncExternalStore } from 'react'
import { readCart, subscribeCart } from './cart'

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
