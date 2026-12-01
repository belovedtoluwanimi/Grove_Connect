import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { affiliateCommissions, auditLogs, kycSubmissions, orderItems, orders, payoutAccounts, payoutRequests, subscriptionEarnings, users, type PayoutDetails } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { ServiceError } from './errors'
import { notify, notifyAdmins } from './notifications'
import { resolveBankAccount } from './paystack'

/** Earnings are derived from paid order items, never stored as a mutable balance. */
export async function getEarnings(userId: string, executor: Pick<typeof db, 'select'> = db) {
  const [earned] = await executor
    .select({
      gross: sql<number>`coalesce(sum(${orderItems.unitAmount}), 0)::int`,
      net: sql<number>`coalesce(sum(${orderItems.instructorAmount}), 0)::int`,
      sales: sql<number>`count(*)::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orderItems.instructorId, userId), eq(orders.status, 'paid')))
  // Commission from affiliate links (only while the referred order stays paid).
  const [affiliate] = await executor
    .select({ amount: sql<number>`coalesce(sum(${affiliateCommissions.amount}), 0)::int` })
    .from(affiliateCommissions)
    .innerJoin(orders, eq(orders.id, affiliateCommissions.orderId))
    .where(and(eq(affiliateCommissions.affiliateId, userId), eq(orders.status, 'paid')))
  // Monthly share of the Grove Plus pool.
  const [plus] = await executor
    .select({ amount: sql<number>`coalesce(sum(${subscriptionEarnings.amount}), 0)::int` })
    .from(subscriptionEarnings)
    .where(eq(subscriptionEarnings.instructorId, userId))
  const net = earned.net + affiliate.amount + plus.amount
  const [payouts] = await executor
    .select({
      reserved: sql<number>`coalesce(sum(${payoutRequests.amount}) filter (where ${payoutRequests.status} in ('pending','processing','paid')), 0)::int`,
      paidOut: sql<number>`coalesce(sum(${payoutRequests.amount}) filter (where ${payoutRequests.status} = 'paid'), 0)::int`,
      inFlight: sql<number>`coalesce(sum(${payoutRequests.amount}) filter (where ${payoutRequests.status} in ('pending','processing')), 0)::int`,
    })
    .from(payoutRequests)
    .where(eq(payoutRequests.userId, userId))
  return {
    grossSales: earned.gross,
    netEarnings: net,
    salesEarnings: earned.net,
    affiliateEarnings: affiliate.amount,
    plusEarnings: plus.amount,
    salesCount: earned.sales,
    paidOut: payouts.paidOut,
    inFlight: payouts.inFlight,
    available: net - payouts.reserved,
  }
}

export async function getMonthlyEarnings(userId: string, months = 6) {
  const rows = await db
    .select({ month: sql<string>`to_char(date_trunc('month', ${orders.paidAt}), 'YYYY-MM')`, amount: sql<number>`sum(${orderItems.instructorAmount})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orderItems.instructorId, userId), eq(orders.status, 'paid'), sql`${orders.paidAt} >= date_trunc('month', now()) - make_interval(months => ${months - 1})`))
    .groupBy(sql`1`)
  const byMonth = new Map(rows.map((r) => [r.month, r.amount]))
  const result: { month: string; amount: number }[] = []
  const d = new Date()
  d.setUTCDate(1)
  for (let i = months - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1))
    const key = m.toISOString().slice(0, 7)
    result.push({ month: key, amount: byMonth.get(key) ?? 0 })
  }
  return result
}

const payoutAccountSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('bank'), bankCode: z.string().trim().min(2).max(10), bankName: z.string().trim().min(2).max(100), accountNumber: z.string().trim().regex(/^\d{10}$/, 'Account numbers are 10 digits') }),
  z.object({ method: z.literal('paypal'), paypalEmail: z.email('Enter your PayPal email') }),
  z.object({ method: z.literal('crypto'), walletAddress: z.string().trim().min(20).max(120), walletNetwork: z.enum(['USDT-TRC20', 'USDT-ERC20', 'USDC-ERC20', 'BTC']) }),
])

export async function savePayoutAccount(userId: string, input: unknown) {
  const parsed = payoutAccountSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const data = parsed.data
  let details: PayoutDetails
  if (data.method === 'bank') {
    // The account name always comes from the bank, never from the form.
    const resolved = await resolveBankAccount(data.accountNumber, data.bankCode)
    details = { bankCode: data.bankCode, bankName: data.bankName, accountNumber: resolved.accountNumber, accountName: resolved.accountName }
  } else if (data.method === 'paypal') details = { paypalEmail: data.paypalEmail }
  else details = { walletAddress: data.walletAddress, walletNetwork: data.walletNetwork }
  await db
    .insert(payoutAccounts)
    .values({ userId, method: data.method, details })
    .onConflictDoUpdate({ target: payoutAccounts.userId, set: { method: data.method, details, updatedAt: new Date() } })
  return details
}

export async function getPayoutAccount(userId: string) {
  const [account] = await db.select().from(payoutAccounts).where(eq(payoutAccounts.userId, userId))
  return account ?? null
}

/**
 * Creates a payout request. The tutor's row is locked for the duration so two concurrent
 * requests can't both spend the same balance.
 */
export async function requestPayout(userId: string, amountMinor: number) {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) throw new ServiceError('Enter a valid amount.')
  if (amountMinor < env.payoutMinimumAmount) throw new ServiceError(`The minimum payout is ₦${(env.payoutMinimumAmount / 100).toLocaleString('en-NG')}.`)
  const request = await db.transaction(async (tx) => {
    const [user] = await tx.select({ role: users.role, kycStatus: users.kycStatus }).from(users).where(eq(users.id, userId)).for('update')
    // Tutors, plus anyone with affiliate earnings, can be paid out (the balance check below guards the rest).
    if (!user) throw new ServiceError('Sign in again to continue.')
    if (user.kycStatus !== 'verified') throw new ServiceError('Verify your identity before requesting a payout.', 'kyc_required')
    const [account] = await tx.select().from(payoutAccounts).where(eq(payoutAccounts.userId, userId))
    if (!account) throw new ServiceError('Add a payout account first.', 'no_account')
    const { available } = await getEarnings(userId, tx)
    if (amountMinor > available) throw new ServiceError('That is more than your available balance.', 'insufficient')
    const [created] = await tx.insert(payoutRequests).values({ userId, amount: amountMinor, currency: 'NGN', method: account.method, details: account.details }).returning()
    return created
  })
  await notifyAdmins({ title: 'Payout requested', message: `A user requested a payout of ₦${(amountMinor / 100).toLocaleString('en-NG')}.`, link: '/admin/payouts' })
  return request
}

export async function listPayoutRequests(userId: string) {
  return db.select().from(payoutRequests).where(eq(payoutRequests.userId, userId)).orderBy(desc(payoutRequests.createdAt)).limit(50)
}

const TRANSITIONS: Record<string, string[]> = {
  pending: ['processing', 'paid', 'failed', 'cancelled'],
  processing: ['paid', 'failed'],
}

export async function adminUpdatePayout(adminId: string, payoutId: string, status: 'processing' | 'paid' | 'failed' | 'cancelled', note?: string) {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(payoutRequests).where(eq(payoutRequests.id, payoutId)).for('update')
    if (!current) throw new ServiceError('Payout not found.')
    if (!TRANSITIONS[current.status]?.includes(status)) throw new ServiceError(`A ${current.status} payout can’t be marked ${status}.`)
    await tx.update(payoutRequests).set({ status, note: note?.trim() || null, processedBy: adminId, processedAt: new Date() }).where(eq(payoutRequests.id, payoutId))
    await tx.insert(auditLogs).values({ actorId: adminId, action: `payout.${status}`, targetType: 'payout', targetId: payoutId, metadata: { amount: current.amount, note: note ?? null } })
    const amount = `₦${(current.amount / 100).toLocaleString('en-NG')}`
    const message =
      status === 'paid' ? `Your payout of ${amount} has been sent.` : status === 'processing' ? `Your payout of ${amount} is being processed.` : `Your payout of ${amount} was ${status}. ${note ?? ''} The amount is back in your balance.`
    await notify({ userId: current.userId, type: status === 'paid' ? 'success' : status === 'processing' ? 'info' : 'warning', title: 'Payout update', message, link: '/studio/earnings' }, tx)
  })
}

export async function listAllPayouts(statuses?: ('pending' | 'processing' | 'paid' | 'failed' | 'cancelled')[]) {
  return db
    .select({ payout: payoutRequests, name: users.fullName, email: users.email })
    .from(payoutRequests)
    .innerJoin(users, eq(users.id, payoutRequests.userId))
    .where(statuses ? inArray(payoutRequests.status, statuses) : undefined)
    .orderBy(desc(payoutRequests.createdAt))
    .limit(200)
}

// ---------------------------------------------------------------------------
// Identity verification (KYC) — reviewed by a Grove admin before payouts are allowed.
// ---------------------------------------------------------------------------

export const ID_TYPES = ['NIN', 'BVN', 'International passport', 'Driver’s licence', 'Voter’s card'] as const

const kycSchema = z.object({
  legalName: z.string().trim().min(3, 'Enter your full legal name').max(120),
  idType: z.enum(ID_TYPES),
  idNumber: z.string().trim().min(5, 'Enter the ID number').max(40).regex(/^[A-Za-z0-9 -]+$/, 'Use letters and numbers only'),
})

export async function submitKyc(userId: string, input: unknown) {
  const parsed = kycSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  await db.transaction(async (tx) => {
    const [user] = await tx.select({ kycStatus: users.kycStatus }).from(users).where(eq(users.id, userId)).for('update')
    if (user?.kycStatus === 'pending') throw new ServiceError('Your verification is already being reviewed.')
    if (user?.kycStatus === 'verified') throw new ServiceError('You are already verified.')
    await tx.insert(kycSubmissions).values({ userId, ...parsed.data })
    await tx.update(users).set({ kycStatus: 'pending' }).where(eq(users.id, userId))
  })
  await notifyAdmins({ title: 'Identity verification submitted', message: 'A tutor submitted identity details for review.', link: '/admin/users?filter=kyc' })
}

export async function adminReviewKyc(adminId: string, submissionId: string, approve: boolean, note?: string) {
  await db.transaction(async (tx) => {
    const [submission] = await tx
      .update(kycSubmissions)
      .set({ status: approve ? 'verified' : 'rejected', reviewNote: note?.trim() || null, reviewedBy: adminId, reviewedAt: new Date() })
      .where(and(eq(kycSubmissions.id, submissionId), eq(kycSubmissions.status, 'pending')))
      .returning()
    if (!submission) throw new ServiceError('This submission has already been reviewed.')
    await tx.update(users).set({ kycStatus: approve ? 'verified' : 'rejected' }).where(eq(users.id, submission.userId))
    await tx.insert(auditLogs).values({ actorId: adminId, action: approve ? 'kyc.approve' : 'kyc.reject', targetType: 'user', targetId: submission.userId, metadata: note ? { note } : {} })
    await notify(
      { userId: submission.userId, type: approve ? 'success' : 'warning', title: approve ? 'Identity verified' : 'Verification unsuccessful', message: approve ? 'You can now request payouts.' : `We couldn’t verify your identity. ${note ?? 'Please resubmit with correct details.'}`, link: '/studio/earnings' },
      tx,
    )
  })
}

export async function listPendingKyc() {
  return db
    .select({ submission: kycSubmissions, name: users.fullName, email: users.email })
    .from(kycSubmissions)
    .innerJoin(users, eq(users.id, kycSubmissions.userId))
    .where(eq(kycSubmissions.status, 'pending'))
    .orderBy(kycSubmissions.createdAt)
}
