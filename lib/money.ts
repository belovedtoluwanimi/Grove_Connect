/** Money helpers shared by server and client. All amounts are integer minor units (kobo for NGN). */

export const DEFAULT_CURRENCY = 'NGN'

/** Price points offered in the course builder, in naira. */
export const PRICE_TIERS_NAIRA = [0, 5_000, 10_000, 15_000, 20_000, 30_000, 50_000, 75_000, 100_000, 150_000] as const

export const MAX_PRICE_MINOR = 5_000_000 * 100

export function toMinor(major: number): number {
  return Math.round(major * 100)
}

export function formatMoney(amountMinor: number, currency: string = DEFAULT_CURRENCY): string {
  const major = amountMinor / 100
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major)
}

export function formatPrice(amountMinor: number, currency: string = DEFAULT_CURRENCY): string {
  return amountMinor === 0 ? 'Free' : formatMoney(amountMinor, currency)
}
