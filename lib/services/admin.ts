import { and, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { auditLogs, contactMessages, courses, kycSubmissions, orderItems, orders, payoutRequests, users, waitlistEntries, type Role } from '@/lib/db/schema'
import { ServiceError } from './errors'
import { notify } from './notifications'

/** Counts of things waiting on an admin. Used by the nav and overview. */
export async function getPendingCounts() {
  const [row] = await db.execute<{ review: number; payouts: number; kyc: number; inbox: number }>(sql`
    select
      (select count(*)::int from ${courses} where status = 'in_review') as review,
      (select count(*)::int from ${payoutRequests} where status in ('pending','processing')) as payouts,
      (select count(*)::int from ${kycSubmissions} where status = 'pending') as kyc,
      (select count(*)::int from ${contactMessages} where handled_at is null) as inbox
  `).then((r) => r.rows)
  return row ?? { review: 0, payouts: 0, kyc: 0, inbox: 0 }
}

export async function getPlatformStats() {
  const [row] = await db.execute<{
    students: number
    tutors: number
    admins: number
    published: number
    paid_orders: number
    gross: number
    fees: number
    tutor_earnings: number
    paid_out: number
  }>(sql`
    select
      (select count(*)::int from ${users} where role = 'student') as students,
      (select count(*)::int from ${users} where role = 'tutor') as tutors,
      (select count(*)::int from ${users} where role = 'admin') as admins,
      (select count(*)::int from ${courses} where status = 'published') as published,
      (select count(*)::int from ${orders} where status = 'paid') as paid_orders,
      (select coalesce(sum(total_amount), 0)::bigint::float8 from ${orders} where status = 'paid') as gross,
      (select coalesce(sum(platform_fee_amount), 0)::bigint::float8 from ${orders} where status = 'paid') as fees,
      (select coalesce(sum(instructor_amount), 0)::bigint::float8 from ${orders} where status = 'paid') as tutor_earnings,
      (select coalesce(sum(amount), 0)::bigint::float8 from ${payoutRequests} where status = 'paid') as paid_out
  `).then((r) => r.rows)
  return row
}

export async function recentAudit(limit = 15) {
  return db
    .select({ id: auditLogs.id, action: auditLogs.action, targetType: auditLogs.targetType, targetId: auditLogs.targetId, metadata: auditLogs.metadata, createdAt: auditLogs.createdAt, actorName: users.fullName })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export const USERS_PAGE_SIZE = 50

function escapeLike(value: string) {
  return value.replace(/[%_\\]/g, (c) => `\\${c}`)
}

export async function searchUsers({ q, role, page = 1 }: { q?: string; role?: string; page?: number }) {
  const conditions: SQL[] = []
  const term = q?.trim().slice(0, 100)
  if (term) {
    const pattern = `%${escapeLike(term)}%`
    conditions.push(or(ilike(users.fullName, pattern), ilike(users.email, pattern))!)
  }
  if (role === 'student' || role === 'tutor' || role === 'admin') conditions.push(eq(users.role, role))
  const where = conditions.length ? and(...conditions) : undefined
  const safePage = Math.max(1, Math.floor(page) || 1)
  const rows = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, role: users.role, kycStatus: users.kycStatus, avatarUrl: users.avatarUrl, createdAt: users.createdAt, twoFactorEnabled: users.twoFactorEnabled })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(USERS_PAGE_SIZE + 1)
    .offset((safePage - 1) * USERS_PAGE_SIZE)
  return { rows: rows.slice(0, USERS_PAGE_SIZE), hasMore: rows.length > USERS_PAGE_SIZE, page: safePage }
}

const roleSchema = z.enum(['student', 'tutor', 'admin'])

export async function setUserRole(adminId: string, userId: string, roleInput: unknown) {
  const role = roleSchema.safeParse(roleInput)
  if (!role.success) throw new ServiceError('Choose a valid role.')
  if (!z.uuid().safeParse(userId).success) throw new ServiceError('User not found.')
  if (userId === adminId) throw new ServiceError('You can’t change your own role.')
  await db.transaction(async (tx) => {
    const [current] = await tx.select({ role: users.role }).from(users).where(eq(users.id, userId)).for('update')
    if (!current) throw new ServiceError('User not found.')
    if (current.role === role.data) return
    await tx.update(users).set({ role: role.data as Role }).where(eq(users.id, userId))
    await tx.insert(auditLogs).values({ actorId: adminId, action: 'user.role', targetType: 'user', targetId: userId, metadata: { from: current.role, to: role.data } })
    await notify({ userId, title: 'Your account was updated', message: `Your Grove role is now ${role.data}.` }, tx)
  })
}

/** Full KYC submission (including the unmasked ID number). Each reveal is audited. */
export async function revealKycSubmission(adminId: string, submissionId: string) {
  if (!z.uuid().safeParse(submissionId).success) return null
  const [row] = await db
    .select({ submission: kycSubmissions, name: users.fullName, email: users.email })
    .from(kycSubmissions)
    .innerJoin(users, eq(users.id, kycSubmissions.userId))
    .where(eq(kycSubmissions.id, submissionId))
  if (!row) return null
  await db.insert(auditLogs).values({ actorId: adminId, action: 'kyc.reveal', targetType: 'user', targetId: row.submission.userId, metadata: { submissionId } })
  return row
}

export function maskId(value: string) {
  const clean = value.replace(/\s+/g, '')
  return clean.length <= 4 ? '••••' : `${'•'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

export async function listPublishedForAdmin() {
  return db
    .select({ id: courses.id, slug: courses.slug, title: courses.title, publishedAt: courses.publishedAt, priceAmount: courses.priceAmount, currency: courses.currency, instructorName: users.fullName })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(eq(courses.status, 'published'))
    .orderBy(desc(courses.publishedAt))
    .limit(200)
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const ORDER_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const

export async function listOrdersForAdmin(status?: string) {
  const filter = (ORDER_STATUSES as readonly string[]).includes(status ?? '') ? eq(orders.status, status as (typeof ORDER_STATUSES)[number]) : undefined
  return db
    .select({
      id: orders.id,
      reference: orders.reference,
      status: orders.status,
      totalAmount: orders.totalAmount,
      platformFeeAmount: orders.platformFeeAmount,
      currency: orders.currency,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      failureReason: orders.failureReason,
      buyerEmail: users.email,
      items: sql<string[]>`(select coalesce(array_agg(oi.title order by oi.title), '{}') from ${orderItems} oi where oi.order_id = ${orders.id})`,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(filter)
    .orderBy(desc(orders.createdAt))
    .limit(200)
}

// ---------------------------------------------------------------------------
// Inbox & waitlists
// ---------------------------------------------------------------------------

export async function listContactMessages(showHandled: boolean) {
  return db
    .select()
    .from(contactMessages)
    .where(showHandled ? undefined : isNull(contactMessages.handledAt))
    .orderBy(desc(contactMessages.createdAt))
    .limit(200)
}

export async function markContactHandled(adminId: string, messageId: string) {
  if (!z.uuid().safeParse(messageId).success) throw new ServiceError('Message not found.')
  const [row] = await db
    .update(contactMessages)
    .set({ handledAt: new Date() })
    .where(and(eq(contactMessages.id, messageId), isNull(contactMessages.handledAt)))
    .returning({ id: contactMessages.id })
  if (!row) throw new ServiceError('This message was already handled.')
  await db.insert(auditLogs).values({ actorId: adminId, action: 'contact.handled', targetType: 'contact_message', targetId: messageId })
}

export async function waitlistCounts() {
  return db.select({ list: waitlistEntries.list, count: sql<number>`count(*)::int` }).from(waitlistEntries).groupBy(waitlistEntries.list)
}

function csvCell(value: string) {
  // Quote and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

export async function waitlistCsv() {
  const rows = await db.select().from(waitlistEntries).orderBy(waitlistEntries.list, waitlistEntries.createdAt)
  const lines = ['list,email,joined_at', ...rows.map((r) => [r.list, r.email, r.createdAt.toISOString()].map(csvCell).join(','))]
  return lines.join('\n') + '\n'
}

export async function getUserSummary(userId: string) {
  const [row] = await db.select({ id: users.id, fullName: users.fullName, email: users.email, avatarUrl: users.avatarUrl, bio: users.bio, kycStatus: users.kycStatus }).from(users).where(eq(users.id, userId))
  return row ?? null
}
