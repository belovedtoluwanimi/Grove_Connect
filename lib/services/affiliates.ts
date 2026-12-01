import { and, desc, eq, sql } from 'drizzle-orm'
import { db, type Executor } from '@/lib/db'
import { affiliateCommissions, orders, users } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { randomToken } from '@/lib/auth/crypto'

export const REFERRAL_COOKIE = 'gc_ref'
export const REFERRAL_COOKIE_DAYS = 30

const CODE_RE = /^[A-Z0-9]{6,16}$/

export async function getOrCreateReferralCode(userId: string): Promise<string> {
  const [user] = await db.select({ code: users.referralCode }).from(users).where(eq(users.id, userId))
  if (user?.code) return user.code
  for (let i = 0; i < 5; i++) {
    const code = randomToken(8).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8).padEnd(8, '7')
    const [updated] = await db
      .update(users)
      .set({ referralCode: code })
      .where(and(eq(users.id, userId), sql`${users.referralCode} is null`, sql`not exists (select 1 from users u where u.referral_code = ${code})`))
      .returning({ code: users.referralCode })
    if (updated?.code) return updated.code
    const [again] = await db.select({ code: users.referralCode }).from(users).where(eq(users.id, userId))
    if (again?.code) return again.code
  }
  throw new Error('Could not allocate a referral code')
}

/** The affiliate behind a referral code, unless it's the buyer themself. */
export async function resolveAffiliate(code: string | undefined | null, buyerId: string, executor: Executor = db): Promise<string | null> {
  const clean = code?.trim().toUpperCase()
  if (!clean || !CODE_RE.test(clean)) return null
  const [user] = await executor.select({ id: users.id }).from(users).where(eq(users.referralCode, clean))
  return user && user.id !== buyerId ? user.id : null
}

export function isReferralCode(code: string) {
  return CODE_RE.test(code.trim().toUpperCase())
}

/** Commission for a paid order: a share of the sale, never more than Grove's own fee. */
export function commissionFor(order: { totalAmount: number; platformFeeAmount: number }, bps = env.affiliateCommissionBps) {
  return Math.min(order.platformFeeAmount, Math.floor((order.totalAmount * bps) / 10_000))
}

export async function recordCommission(executor: Executor, order: { id: string; affiliateId: string | null; totalAmount: number; platformFeeAmount: number }) {
  if (!order.affiliateId) return 0
  const amount = commissionFor(order)
  if (amount <= 0) return 0
  await executor.insert(affiliateCommissions).values({ orderId: order.id, affiliateId: order.affiliateId, amount }).onConflictDoNothing()
  return amount
}

export async function getAffiliateStats(userId: string) {
  const [totals] = await db
    .select({ sales: sql<number>`count(*)::int`, earned: sql<number>`coalesce(sum(${affiliateCommissions.amount}), 0)::int` })
    .from(affiliateCommissions)
    .innerJoin(orders, eq(orders.id, affiliateCommissions.orderId))
    .where(and(eq(affiliateCommissions.affiliateId, userId), eq(orders.status, 'paid')))
  const recent = await db
    .select({ amount: affiliateCommissions.amount, createdAt: affiliateCommissions.createdAt, status: orders.status, kind: orders.kind })
    .from(affiliateCommissions)
    .innerJoin(orders, eq(orders.id, affiliateCommissions.orderId))
    .where(eq(affiliateCommissions.affiliateId, userId))
    .orderBy(desc(affiliateCommissions.createdAt))
    .limit(20)
  return { ...totals, recent }
}
