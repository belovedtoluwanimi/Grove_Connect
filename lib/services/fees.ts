/**
 * The single place Grove's commission is calculated. Every order item stores the result, so
 * historical splits stay auditable even if the configured rate changes later.
 */

export type FeeSplit = { gross: number; platformFee: number; instructorAmount: number; feeBps: number }

export function splitAmount(grossMinor: number, feeBps: number): FeeSplit {
  if (!Number.isInteger(grossMinor) || grossMinor < 0) throw new Error('Amount must be a non-negative integer in minor units')
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) throw new Error('Fee must be between 0 and 10000 basis points')
  // Round half up, in integer arithmetic (no floating point on money).
  const platformFee = Math.floor((grossMinor * feeBps + 5_000) / 10_000)
  return { gross: grossMinor, platformFee, instructorAmount: grossMinor - platformFee, feeBps }
}

export function sumSplits(splits: FeeSplit[]) {
  return splits.reduce(
    (acc, s) => ({
      gross: acc.gross + s.gross,
      platformFee: acc.platformFee + s.platformFee,
      instructorAmount: acc.instructorAmount + s.instructorAmount,
    }),
    { gross: 0, platformFee: 0, instructorAmount: 0 },
  )
}
