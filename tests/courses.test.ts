import { describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { courses, enrollments } from '@/lib/db/schema'
import { createDraft, saveDraft, submitForReview, decideCourse, getPublicCourse, listPublishedCourses, listInstructorCourses, titleSimilarity, deleteCourse } from '@/lib/services/courses'
import { getLearningContext, setLectureComplete, saveReview } from '@/lib/services/learning'
import { cloudinarySignature } from '@/lib/services/uploads'
import { safeRedirectPath } from '@/lib/media'
import { makeCourse, makeUser, sampleCurriculum } from './factories'

const completeDraft = () => ({
  title: 'Cinematic video editing on a phone',
  subtitle: 'Shoot and cut films people want to watch',
  description: 'A practical course. '.repeat(10),
  category: 'Video & Film',
  level: 'beginner',
  thumbnailUrl: 'https://res.cloudinary.com/grove-test/image/upload/thumb.jpg',
  priceAmount: 1_500_000,
  objectives: ['Plan a shoot', 'Light a scene', 'Cut to music', 'Colour grade'],
  prerequisites: ['A smartphone'],
  curriculum: sampleCurriculum(),
})

describe('course authoring', () => {
  it('only lets the owner edit a course', async () => {
    const owner = await makeUser('tutor')
    const other = await makeUser('tutor')
    const id = await createDraft(owner.id)
    await expect(saveDraft(other, id, completeDraft())).rejects.toThrow(/not found/)
    await saveDraft(owner, id, completeDraft())
  })

  it('sanitises article HTML to prevent stored XSS', async () => {
    const owner = await makeUser('tutor')
    const id = await createDraft(owner.id)
    const draft = completeDraft()
    draft.curriculum[0].items.push({ id: 'art', title: 'Notes', type: 'article', content: '<p onclick="steal()">Hi<script>alert(1)</script><a href="javascript:alert(1)">x</a><img src=x onerror=alert(1)></p>', resources: [], isFreePreview: false } as never)
    await saveDraft(owner, id, draft)
    const [row] = await db.select().from(courses).where(eq(courses.id, id))
    const html = row.curriculum[0].items.find((i) => i.id === 'art')!.content!
    expect(html).not.toMatch(/script|onclick|onerror|javascript:/i)
    expect(html).toContain('Hi')
  })

  it('rejects media that was not uploaded through Grove', async () => {
    const owner = await makeUser('tutor')
    const id = await createDraft(owner.id)
    await expect(saveDraft(owner, id, { ...completeDraft(), thumbnailUrl: 'https://evil.example.com/x.png' })).rejects.toThrow(/Upload this file/)
    await expect(saveDraft(owner, id, { ...completeDraft(), thumbnailUrl: 'javascript:alert(1)' })).rejects.toThrow()
  })

  it('blocks incomplete submissions and moves complete ones into review', async () => {
    const owner = await makeUser('tutor')
    const id = await createDraft(owner.id)
    await expect(submitForReview(owner, id)).rejects.toThrow(/Before submitting/)
    await saveDraft(owner, id, completeDraft())
    await submitForReview(owner, id)
    const [row] = await db.select().from(courses).where(eq(courses.id, id))
    expect(row.status).toBe('in_review')
    expect(row.slug).toMatch(/^cinematic-video-editing-on-a-phone-/)
    await expect(saveDraft(owner, id, completeDraft())).rejects.toThrow(/being reviewed/)
  })

  it('publishes on approval and requires a reason to reject', async () => {
    const owner = await makeUser('tutor')
    const admin = await makeUser('admin')
    const id = await createDraft(owner.id)
    await saveDraft(owner, id, completeDraft())
    await submitForReview(owner, id)
    await expect(decideCourse(admin.id, id, 'reject')).rejects.toThrow(/what to fix/)
    await decideCourse(admin.id, id, 'approve')
    const [row] = await db.select().from(courses).where(eq(courses.id, id))
    expect(row.status).toBe('published')
    expect((await listPublishedCourses()).map((c) => c.id)).toContain(id)
    await expect(decideCourse(admin.id, id, 'approve')).rejects.toThrow(/no longer awaiting/)
  })

  it('refuses to delete courses that have students', async () => {
    const owner = await makeUser('tutor')
    const student = await makeUser()
    const course = await makeCourse(owner.id)
    await db.insert(enrollments).values({ userId: student.id, courseId: course.id, source: 'free' })
    await expect(deleteCourse(owner, course.id)).rejects.toThrow(/has students/)
  })

  it('scores title similarity', () => {
    expect(titleSimilarity('Video Editing Basics', 'Video editing basics!')).toBeGreaterThan(0.9)
    expect(titleSimilarity('Video Editing Basics', 'Intro to Python')).toBeLessThan(0.3)
  })
})

describe('catalog and access', () => {
  it('hides drafts and strips paid lecture media from public pages', async () => {
    const tutor = await makeUser('tutor')
    const published = await makeCourse(tutor.id)
    const draft = await makeCourse(tutor.id, { status: 'draft' })
    const ids = (await listPublishedCourses()).map((c) => c.id)
    expect(ids).toContain(published.id)
    expect(ids).not.toContain(draft.id)
    expect(await getPublicCourse(draft.slug)).toBeNull()
    const page = await getPublicCourse(published.slug)
    const lectures = page!.outline.flatMap((s) => s.items)
    expect(lectures.find((l) => l.id === 'l1')!.previewVideoUrl).toBeTruthy() // free preview
    expect(lectures.find((l) => l.id === 'l2')!.previewVideoUrl).toBeUndefined()
    expect(JSON.stringify(page)).not.toContain('l2.mp4')
  })

  it('search is safe against LIKE wildcards', async () => {
    const tutor = await makeUser('tutor')
    await makeCourse(tutor.id, { title: 'Design 101' })
    expect(await listPublishedCourses({ q: '%' })).toHaveLength(0)
    expect(await listPublishedCourses({ q: 'design' })).toHaveLength(1)
  })

  it('only enrolled students, the instructor and admins can open the player', async () => {
    const tutor = await makeUser('tutor')
    const stranger = await makeUser()
    const student = await makeUser()
    const admin = await makeUser('admin')
    const course = await makeCourse(tutor.id)
    expect((await getLearningContext(stranger, course.slug)).status).toBe('forbidden')
    await db.insert(enrollments).values({ userId: student.id, courseId: course.id, source: 'free' })
    expect((await getLearningContext(student, course.slug)).status).toBe('ok')
    expect((await getLearningContext(tutor, course.slug)).status).toBe('ok')
    expect((await getLearningContext(admin, course.slug)).status).toBe('ok')
  })

  it('tracks progress, issues one certificate on completion, and gates reviews', async () => {
    const tutor = await makeUser('tutor')
    const student = await makeUser()
    const course = await makeCourse(tutor.id)
    await expect(setLectureComplete(student.id, course.id, 'l1', true)).rejects.toThrow(/Enrol/)
    await expect(saveReview(student.id, course.id, { rating: 5 })).rejects.toThrow(/enrolled/)
    await db.insert(enrollments).values({ userId: student.id, courseId: course.id, source: 'free' })
    await expect(setLectureComplete(student.id, course.id, 'nope', true)).rejects.toThrow(/not found/)
    let result
    for (const id of ['l1', 'l2', 'l3', 'l4', 'l5']) result = await setLectureComplete(student.id, course.id, id, true)
    expect(result).toMatchObject({ finished: true, completedCount: 5 })
    expect(result!.certificateCode).toMatch(/^[A-Z0-9]{12}$/)
    const again = await setLectureComplete(student.id, course.id, 'l5', true)
    expect(again.certificateCode).toBe(result!.certificateCode)
    await saveReview(student.id, course.id, { rating: 4, comment: 'Great' })
    await saveReview(student.id, course.id, { rating: 5, comment: 'Even better' })
    await expect(saveReview(student.id, course.id, { rating: 9 })).rejects.toThrow()
  })
})

describe('helpers', () => {
  it('matches the Cloudinary documented signature example', () => {
    const sig = cloudinarySignature({ eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 }, 'abcd')
    expect(sig).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e')
  })
  it('only allows same-origin redirect paths', () => {
    expect(safeRedirectPath('/courses')).toBe('/courses')
    expect(safeRedirectPath('//evil.com')).toBe('/dashboard')
    expect(safeRedirectPath('/\\evil.com')).toBe('/dashboard')
    expect(safeRedirectPath('https://evil.com')).toBe('/dashboard')
  })
})

describe('course statistics', () => {
  // Regression: correlated subqueries used a bare "id" that bound to the inner table, so ratings,
  // student counts and the tutor studio (ambiguous column) were wrong or crashed.
  it('counts ratings, reviews and students per course', async () => {
    const tutor = await makeUser('tutor')
    const course = await makeCourse(tutor.id)
    const other = await makeCourse(tutor.id)
    for (const rating of [5, 4]) {
      const student = await makeUser()
      await db.insert(enrollments).values({ userId: student.id, courseId: course.id, source: 'free' })
      await saveReview(student.id, course.id, { rating, comment: 'Clear, practical and well paced lessons.' })
    }
    const listed = await listPublishedCourses({}, 100)
    const card = listed.find((c) => c.id === course.id)!
    expect(card.rating).toBe(4.5)
    expect(card.reviewCount).toBe(2)
    expect(listed.find((c) => c.id === other.id)!.reviewCount).toBe(0)
    const studio = await listInstructorCourses(tutor.id)
    const row = studio.find((c) => c.id === course.id)!
    expect(row.studentCount).toBe(2)
    expect(row.earnings).toBe(0)
  })
})
