import { describe, expect, it } from 'vitest'
import { splitAmount, sumSplits } from '@/lib/services/fees'

describe('fee service', () => {
  it('splits ₦10,000 at 5% into ₦500 / ₦9,500', () => {
    expect(splitAmount(1_000_000, 500)).toEqual({ gross: 1_000_000, platformFee: 50_000, instructorAmount: 950_000, feeBps: 500 })
  })
  it('applies the default 20% commission (tutor keeps 80%)', () => {
    expect(splitAmount(1_500_000, 2000)).toMatchObject({ platformFee: 300_000, instructorAmount: 1_200_000 })
  })
  it('rounds half up on fractional kobo and always sums to gross', () => {
    for (const amount of [1, 3, 99, 12_345, 999_999]) {
      for (const bps of [0, 1, 333, 2000, 10_000]) {
        const s = splitAmount(amount, bps)
        expect(s.platformFee + s.instructorAmount).toBe(amount)
        expect(Number.isInteger(s.platformFee)).toBe(true)
      }
    }
    expect(splitAmount(5, 1000).platformFee).toBe(1) // 0.5 → 1
  })
  it('rejects invalid input', () => {
    expect(() => splitAmount(-1, 2000)).toThrow()
    expect(() => splitAmount(10.5, 2000)).toThrow()
    expect(() => splitAmount(100, 10_001)).toThrow()
  })
  it('sums line items', () => {
    expect(sumSplits([splitAmount(1000, 2000), splitAmount(2000, 2000)])).toEqual({ gross: 3000, platformFee: 600, instructorAmount: 2400 })
  })
})
