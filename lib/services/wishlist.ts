import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { courses, users, wishlistItems } from '@/lib/db/schema'
import { ServiceError } from './errors'
import { cardFields } from './courses'
import type { CourseCard } from '@/lib/course-meta'

export async function toggleWishlist(userId: string, courseId: string): Promise<boolean> {
  if (!z.uuid().safeParse(courseId).success) throw new ServiceError('Course not found.')
  const removed = await db.delete(wishlistItems).where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.courseId, courseId))).returning({ courseId: wishlistItems.courseId })
  if (removed.length) return false
  const [course] = await db.select({ status: courses.status }).from(courses).where(eq(courses.id, courseId))
  if (!course || course.status !== 'published') throw new ServiceError('Course not found.')
  await db.insert(wishlistItems).values({ userId, courseId }).onConflictDoNothing()
  return true
}

export async function isWishlisted(userId: string, courseId: string) {
  const [row] = await db.select({ courseId: wishlistItems.courseId }).from(wishlistItems).where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.courseId, courseId)))
  return Boolean(row)
}

export async function listWishlist(userId: string): Promise<CourseCard[]> {
  return db
    .select(cardFields)
    .from(wishlistItems)
    .innerJoin(courses, eq(courses.id, wishlistItems.courseId))
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(eq(wishlistItems.userId, userId), eq(courses.status, 'published')))
    .orderBy(desc(wishlistItems.createdAt))
}
