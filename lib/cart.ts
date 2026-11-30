'use client'

/** The cart only ever stores course ids. Prices are always resolved on the server at checkout. */
const KEY = 'grove_cart'
const EVENT = 'grove-cart-change'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function readCart(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    if (!Array.isArray(raw)) return []
    // Older versions stored full course objects (including a client-side price) — keep just the id.
    const ids = raw.map((v) => (typeof v === 'string' ? v : v && typeof v === 'object' && 'id' in v ? String((v as { id: unknown }).id) : '')).filter((id) => UUID.test(id))
    return [...new Set(ids)].slice(0, 20)
  } catch {
    return []
  }
}

function write(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
    localStorage.removeItem('grove_checkout_session')
  } catch {
    /* storage unavailable (private mode) — cart simply won't persist */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function addToCart(id: string) {
  write([...new Set([...readCart(), id])])
}

export function removeFromCart(id: string) {
  write(readCart().filter((c) => c !== id))
}

export function clearCart(ids?: string[]) {
  write(ids ? readCart().filter((c) => !ids.includes(c)) : [])
}

export function subscribeCart(callback: () => void) {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}
