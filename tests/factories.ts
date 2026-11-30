import { db } from '@/lib/db'
import { courses, users, type Role } from '@/lib/db/schema'
import type { Curriculum } from '@/lib/validation/curriculum'
import { hashPassword } from '@/lib/auth/crypto'

let n = 0

export async function makeUser(role: Role = 'student', overrides: Partial<typeof users.$inferInsert> = {}) {
  n++
  const [user] = await db
    .insert(users)
    .values({ email: `user${n}-${Date.now()}@example.com`, fullName: `User ${n}`, role, passwordHash: await hashPassword('correct horse battery'), ...overrides })
    .returning()
  return user
}

export function sampleCurriculum(): Curriculum {
  const video = (id: string, preview = false) => ({ id, title: `Lecture ${id}`, type: 'video' as const, videoUrl: `https://res.cloudinary.com/grove-test/video/upload/${id}.mp4`, resources: [], isFreePreview: preview })
  return [
    { id: 's1', title: 'Getting started', items: [video('l1', true), video('l2'), video('l3')] },
    { id: 's2', title: 'Going deeper', items: [video('l4'), video('l5')] },
  ]
}

export async function makeCourse(instructorId: string, overrides: Partial<typeof courses.$inferInsert> = {}) {
  n++
  const [course] = await db
    .insert(courses)
    .values({
      instructorId,
      slug: `course-${n}-${Date.now()}`,
      title: `Course ${n}`,
      status: 'published',
      priceAmount: 1_000_000,
      curriculum: sampleCurriculum(),
      publishedAt: new Date(),
      ...overrides,
    })
    .returning()
  return course
}
