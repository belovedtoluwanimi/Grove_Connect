import { afterEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { payoutAccounts, payoutRequests, users } from '@/lib/db/schema'
import { startCheckout, confirmPayment } from '@/lib/services/orders'
import { adminUpdatePayout, getEarnings, requestPayout, submitKyc, adminReviewKyc, savePayoutAccount } from '@/lib/services/payouts'
import { kycSubmissions } from '@/lib/db/schema'
import { makeCourse, makeUser } from './factories'

afterEach(() => vi.unstubAllGlobals())

async function tutorWithSale(price = 1_000_000) {
  const tutor = await makeUser('tutor', { kycStatus: 'verified' })
  const buyer = await makeUser()
  const course = await makeCourse(tutor.id, { priceAmount: price })
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://x', reference: JSON.parse(String(init?.body)).reference } }))))
  const res = await startCheckout(buyer.id, [course.id])
  if (res.kind !== 'redirect') throw new Error('expected redirect')
  await confirmPayment(res.reference, async () => ({ id: 1, status: 'success', reference: res.reference, amount: price, currency: 'NGN' }))
  await db.insert(payoutAccounts).values({ userId: tutor.id, method: 'paypal', details: { paypalEmail: 'tutor@example.com' } })
  return tutor
}

describe('earnings and payouts', () => {
  it('derives the balance from paid sales minus reserved payouts', async () => {
    const tutor = await tutorWithSale()
    expect(await getEarnings(tutor.id)).toMatchObject({ grossSales: 1_000_000, netEarnings: 800_000, available: 800_000 })
    await requestPayout(tutor.id, 300_000)
    expect((await getEarnings(tutor.id)).available).toBe(500_000)
  })

  it('rejects payouts above the available balance or below the minimum', async () => {
    const tutor = await tutorWithSale()
    await expect(requestPayout(tutor.id, 800_001)).rejects.toThrow(/available balance/)
    await expect(requestPayout(tutor.id, 50_000)).rejects.toThrow(/minimum/)
    await expect(requestPayout(tutor.id, 1.5)).rejects.toThrow()
  })

  it('cannot overspend with concurrent requests', async () => {
    const tutor = await tutorWithSale()
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => requestPayout(tutor.id, 300_000)))
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2) // 2 × 300k ≤ 800k < 3 × 300k
    expect((await getEarnings(tutor.id)).available).toBe(200_000)
  })

  it('requires verified identity and a payout account', async () => {
    const tutor = await tutorWithSale()
    await db.update(users).set({ kycStatus: 'pending' }).where(eq(users.id, tutor.id))
    await expect(requestPayout(tutor.id, 200_000)).rejects.toThrow(/Verify your identity/)
    await db.update(users).set({ kycStatus: 'verified' }).where(eq(users.id, tutor.id))
    await db.delete(payoutAccounts).where(eq(payoutAccounts.userId, tutor.id))
    await expect(requestPayout(tutor.id, 200_000)).rejects.toThrow(/payout account/)
  })

  it('returns failed payouts to the balance', async () => {
    const tutor = await tutorWithSale()
    const admin = await makeUser('admin')
    const p = await requestPayout(tutor.id, 400_000)
    await adminUpdatePayout(admin.id, p.id, 'failed', 'Bank rejected')
    expect((await getEarnings(tutor.id)).available).toBe(800_000)
    await expect(adminUpdatePayout(admin.id, p.id, 'paid')).rejects.toThrow()
  })

  it('resolves bank account names server-side', async () => {
    const tutor = await makeUser('tutor')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: true, data: { account_name: 'ADA OBI', account_number: '0123456789' } }))))
    const details = await savePayoutAccount(tutor.id, { method: 'bank', bankCode: '058', bankName: 'GTBank', accountNumber: '0123456789', accountName: 'Someone Else' })
    expect(details.accountName).toBe('ADA OBI')
  })
})

describe('identity verification', () => {
  it('goes pending → verified only through an admin review', async () => {
    const tutor = await makeUser('tutor')
    const admin = await makeUser('admin')
    await submitKyc(tutor.id, { legalName: 'Ada Obi', idType: 'NIN', idNumber: '12345678901' })
    await expect(submitKyc(tutor.id, { legalName: 'Ada Obi', idType: 'NIN', idNumber: '12345678901' })).rejects.toThrow(/already/)
    const [submission] = await db.select().from(kycSubmissions).where(eq(kycSubmissions.userId, tutor.id))
    await adminReviewKyc(admin.id, submission.id, true)
    const [after] = await db.select().from(users).where(eq(users.id, tutor.id))
    expect(after.kycStatus).toBe('verified')
    await expect(adminReviewKyc(admin.id, submission.id, false)).rejects.toThrow(/already been reviewed/)
  })
})

describe('payout request records', () => {
  it('snapshots the payout account at request time', async () => {
    const tutor = await tutorWithSale()
    const p = await requestPayout(tutor.id, 200_000)
    const [row] = await db.select().from(payoutRequests).where(eq(payoutRequests.id, p.id))
    expect(row).toMatchObject({ method: 'paypal', details: { paypalEmail: 'tutor@example.com' }, status: 'pending' })
  })
})
