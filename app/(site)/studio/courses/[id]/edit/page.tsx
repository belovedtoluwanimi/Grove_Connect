import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth/session'
import { CATEGORIES, getEditableCourse, LEVEL_LABELS } from '@/lib/services/courses'
import { ServiceError } from '@/lib/services/errors'
import { env } from '@/lib/env'
import { isUploadConfigured } from '@/lib/services/uploads'
import { CourseBuilder } from '@/components/studio/builder/course-builder'
import type { BuilderData } from '@/components/studio/builder/types'

export const metadata = { title: 'Course builder' }

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(['tutor'], `/studio/courses/${id}/edit`)
  let course
  try {
    course = await getEditableCourse(user, id)
  } catch (error) {
    if (error instanceof ServiceError) notFound()
    throw error
  }
  const initial: BuilderData = {
    title: course.title,
    subtitle: course.subtitle ?? '',
    description: course.description ?? '',
    language: course.language,
    category: course.category ?? '',
    primaryTopic: course.primaryTopic ?? '',
    level: course.level,
    thumbnailUrl: course.thumbnailUrl,
    promoVideoUrl: course.promoVideoUrl,
    priceAmount: course.priceAmount,
    inSubscription: course.inSubscription,
    objectives: course.objectives.length >= 4 ? course.objectives : [...course.objectives, '', '', '', ''].slice(0, 4),
    prerequisites: course.prerequisites.length ? course.prerequisites : [''],
    curriculum: course.curriculum,
    welcomeMessage: course.welcomeMessage ?? '',
    congratsMessage: course.congratsMessage ?? '',
  }
  return (
    <CourseBuilder
      courseId={course.id}
      slug={course.slug}
      initialStatus={course.status}
      rejectionReason={course.rejectionReason}
      initial={initial}
      initialSavedAt={course.updatedAt.toISOString()}
      feeBps={env.platformFeeBps}
      categories={[...CATEGORIES]}
      levels={Object.entries(LEVEL_LABELS).map(([value, label]) => ({ value, label }))}
      uploadsEnabled={isUploadConfigured()}
    />
  )
}
