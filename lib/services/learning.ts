import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { certificates, courses, enrollments, lectureProgress, reviews, users, type Role } from '@/lib/db/schema'
import { allLectures, parseStoredCurriculum } from '@/lib/validation/curriculum'
import { randomToken } from '@/lib/auth/crypto'
import { ServiceError } from './errors'
import { notify } from './notifications'

type Viewer = { id: string; role: Role }

/** Full course content for someone entitled to it (enrolled student, the instructor, or an admin). */
export async function getLearningContext(viewer: Viewer, slug: string) {
  const [row] = await db
    .select({ course: courses, instructorName: users.fullName, instructorAvatar: users.avatarUrl, instructorBio: users.bio })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(eq(courses.slug, slug))
  if (!row) return { status: 'not_found' as const }
  const { course } = row
  const [enrollment] = await db.select().from(enrollments).where(and(eq(enrollments.userId, viewer.id), eq(enrollments.courseId, course.id)))
  const isOwner = course.instructorId === viewer.id
  const allowed = Boolean(enrollment) || isOwner || viewer.role === 'admin'
  if (!allowed) return { status: 'forbidden' as const, slug: course.slug, published: course.status === 'published' }
  // Enrolled students keep access to archived courses they paid for; drafts are only visible to staff.
  if (!enrollment && !isOwner && viewer.role !== 'admin') return { status: 'forbidden' as const, slug: course.slug, published: false }

  const curriculum = parseStoredCurriculum(course.curriculum)
  const progress = await db
    .select({ lectureId: lectureProgress.lectureId })
    .from(lectureProgress)
    .where(and(eq(lectureProgress.userId, viewer.id), eq(lectureProgress.courseId, course.id)))
  const [myReview] = await db.select().from(reviews).where(and(eq(reviews.userId, viewer.id), eq(reviews.courseId, course.id)))
  const [certificate] = await db.select({ code: certificates.code }).from(certificates).where(and(eq(certificates.userId, viewer.id), eq(certificates.courseId, course.id)))
  if (enrollment) await db.update(enrollments).set({ lastAccessedAt: new Date() }).where(eq(enrollments.id, enrollment.id))

  return {
    status: 'ok' as const,
    course: { ...course, curriculum },
    instructor: { name: row.instructorName, avatarUrl: row.instructorAvatar, bio: row.instructorBio },
    completedLectureIds: progress.map((p) => p.lectureId),
    isEnrolled: Boolean(enrollment),
    isOwner,
    myReview: myReview ?? null,
    certificateCode: certificate?.code ?? null,
  }
}

export async function setLectureComplete(userId: string, courseId: string, lectureId: string, complete: boolean) {
  if (!z.uuid().safeParse(courseId).success) throw new ServiceError('Course not found.')
  const [enrollment] = await db.select().from(enrollments).where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
  if (!enrollment) throw new ServiceError('Enrol in this course to track progress.', 'forbidden')
  const [course] = await db.select({ curriculum: courses.curriculum, title: courses.title, slug: courses.slug }).from(courses).where(eq(courses.id, courseId))
  const lectures = allLectures(parseStoredCurriculum(course?.curriculum))
  if (!lectures.some((l) => l.id === lectureId)) throw new ServiceError('Lecture not found.')

  if (complete) {
    await db.insert(lectureProgress).values({ userId, courseId, lectureId }).onConflictDoNothing()
  } else {
    await db.delete(lectureProgress).where(and(eq(lectureProgress.userId, userId), eq(lectureProgress.courseId, courseId), eq(lectureProgress.lectureId, lectureId)))
  }

  const done = await db.select({ lectureId: lectureProgress.lectureId }).from(lectureProgress).where(and(eq(lectureProgress.userId, userId), eq(lectureProgress.courseId, courseId)))
  const doneSet = new Set(done.map((d) => d.lectureId))
  const completedCount = lectures.filter((l) => doneSet.has(l.id)).length
  const finished = lectures.length > 0 && completedCount === lectures.length

  let certificateCode: string | null = null
  if (finished) {
    const [marked] = await db
      .update(enrollments)
      .set({ completedAt: new Date() })
      .where(and(eq(enrollments.id, enrollment.id), sql`${enrollments.completedAt} is null`))
      .returning({ id: enrollments.id })
    await db.insert(certificates).values({ userId, courseId, code: randomToken(9).toUpperCase().replace(/[^A-Z0-9]/g, '7') }).onConflictDoNothing()
    const [cert] = await db.select({ code: certificates.code }).from(certificates).where(and(eq(certificates.userId, userId), eq(certificates.courseId, courseId)))
    certificateCode = cert?.code ?? null
    if (marked) {
      await notify({ userId, type: 'success', title: 'Course complete', message: `You finished “${course!.title}”. Your certificate is ready.`, link: `/certificates/${certificateCode}` })
    }
  }
  return { completedCount, total: lectures.length, finished, certificateCode }
}

const reviewSchema = z.object({ rating: z.number().int().min(1, 'Choose a rating').max(5), comment: z.string().trim().max(2000).default('') })

export async function saveReview(userId: string, courseId: string, input: unknown) {
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const [enrollment] = await db.select({ id: enrollments.id }).from(enrollments).where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
  if (!enrollment) throw new ServiceError('Only enrolled students can review this course.', 'forbidden')
  await db
    .insert(reviews)
    .values({ userId, courseId, rating: parsed.data.rating, comment: parsed.data.comment })
    .onConflictDoUpdate({ target: [reviews.userId, reviews.courseId], set: { rating: parsed.data.rating, comment: parsed.data.comment, updatedAt: new Date() } })
}

export async function listCourseReviews(courseId: string) {
  return db
    .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, authorName: users.fullName, authorAvatar: users.avatarUrl })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(eq(reviews.courseId, courseId))
    .orderBy(desc(reviews.createdAt))
    .limit(50)
}

/** Everything the student dashboard needs, computed from real records. */
export async function getStudentOverview(userId: string) {
  const rows = await db
    .select({
      courseId: courses.id,
      slug: courses.slug,
      title: courses.title,
      thumbnailUrl: courses.thumbnailUrl,
      instructorName: users.fullName,
      curriculum: courses.curriculum,
      enrolledAt: enrollments.createdAt,
      lastAccessedAt: enrollments.lastAccessedAt,
      completedAt: enrollments.completedAt,
    })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(eq(enrollments.userId, userId))
    .orderBy(sql`coalesce(${enrollments.lastAccessedAt}, ${enrollments.createdAt}) desc`)

  const progressRows = await db.select({ courseId: lectureProgress.courseId, lectureId: lectureProgress.lectureId, completedAt: lectureProgress.completedAt }).from(lectureProgress).where(eq(lectureProgress.userId, userId))
  const certs = await db
    .select({ code: certificates.code, issuedAt: certificates.issuedAt, courseTitle: courses.title })
    .from(certificates)
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.userId, userId))
    .orderBy(desc(certificates.issuedAt))

  const done = new Map<string, Set<string>>()
  for (const p of progressRows) {
    if (!done.has(p.courseId)) done.set(p.courseId, new Set())
    done.get(p.courseId)!.add(p.lectureId)
  }

  const enrolled = rows.map((r) => {
    const lectures = allLectures(parseStoredCurriculum(r.curriculum))
    const completed = lectures.filter((l) => done.get(r.courseId)?.has(l.id)).length
    const next = lectures.find((l) => !done.get(r.courseId)?.has(l.id))
    return {
      courseId: r.courseId,
      slug: r.slug,
      title: r.title,
      thumbnailUrl: r.thumbnailUrl,
      instructorName: r.instructorName,
      totalLectures: lectures.length,
      completedLectures: completed,
      percent: lectures.length ? Math.round((completed / lectures.length) * 100) : 0,
      nextLectureTitle: next?.title ?? null,
      lastAccessedAt: r.lastAccessedAt,
      completedAt: r.completedAt,
    }
  })

  // Learning streak: consecutive days (ending today or yesterday) with at least one completed lecture.
  const days = new Set(progressRows.map((p) => p.completedAt.toISOString().slice(0, 10)))
  let streak = 0
  const cursor = new Date()
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1)
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }

  return { enrolled, certificates: certs, streak, lecturesCompleted: progressRows.length }
}

export async function getCertificate(code: string) {
  if (!/^[A-Z0-9]{6,20}$/.test(code)) return null
  const [row] = await db
    .select({ code: certificates.code, issuedAt: certificates.issuedAt, studentName: users.fullName, courseTitle: courses.title, courseSlug: courses.slug, instructorId: courses.instructorId })
    .from(certificates)
    .innerJoin(users, eq(users.id, certificates.userId))
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.code, code))
  if (!row) return null
  const [instructor] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, row.instructorId))
  return { ...row, instructorName: instructor?.fullName ?? '' }
}
