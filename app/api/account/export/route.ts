import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { certificates, courses, enrollments, kycSubmissions, lectureProgress, notifications, orderItems, orders, payoutRequests, reviews, users } from '@/lib/db/schema'
import { getCurrentUser } from '@/lib/auth/session'
import { rateLimit } from '@/lib/rate-limit'

/** Lets a signed-in person download everything Grove stores about them (NDPA / GDPR access request). */
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await rateLimit(`export:${user.id}`, 5, 3600))) return NextResponse.json({ error: 'Try again later.' }, { status: 429 })
  const [profile] = await db.select().from(users).where(eq(users.id, user.id))
  const { passwordHash: _omit, ...safeProfile } = profile
  void _omit
  const userOrders = await db.select().from(orders).where(eq(orders.userId, user.id))
  const data = {
    exportedAt: new Date().toISOString(),
    platform: 'Grove Connect',
    profile: safeProfile,
    enrollments: await db.select().from(enrollments).where(eq(enrollments.userId, user.id)),
    progress: await db.select().from(lectureProgress).where(eq(lectureProgress.userId, user.id)),
    reviews: await db.select().from(reviews).where(eq(reviews.userId, user.id)),
    certificates: await db.select().from(certificates).where(eq(certificates.userId, user.id)),
    orders: userOrders,
    coursesTaught: await db.select({ id: courses.id, title: courses.title, status: courses.status, createdAt: courses.createdAt }).from(courses).where(eq(courses.instructorId, user.id)),
    sales: await db.select().from(orderItems).where(eq(orderItems.instructorId, user.id)),
    payoutRequests: await db.select().from(payoutRequests).where(eq(payoutRequests.userId, user.id)),
    identityVerification: await db.select({ status: kycSubmissions.status, idType: kycSubmissions.idType, submittedAt: kycSubmissions.createdAt }).from(kycSubmissions).where(eq(kycSubmissions.userId, user.id)),
    notifications: await db.select().from(notifications).where(eq(notifications.userId, user.id)),
  }
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="grove-connect-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
