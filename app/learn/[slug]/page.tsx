import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth/session'
import { getLearningContext } from '@/lib/services/learning'
import { env } from '@/lib/env'
import { Player } from '@/components/learn/player'

export const metadata: Metadata = { title: 'Learning', robots: { index: false } }

export default async function LearnPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lecture?: string }> }) {
  const { slug } = await params
  const { lecture } = await searchParams
  const user = await requireUser(`/learn/${slug}`)
  const ctx = await getLearningContext(user, slug)
  if (ctx.status === 'not_found') notFound()
  if (ctx.status === 'forbidden') {
    if (ctx.published) redirect(`/courses/${ctx.slug}?locked=1`)
    notFound()
  }
  const { course } = ctx
  return (
    <Player
      user={{ id: user.id, autoplay: user.preferences.autoplay ?? true, speed: user.preferences.playbackSpeed ?? 1 }}
      course={{
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        objectives: course.objectives,
        curriculum: course.curriculum,
        welcomeMessage: course.welcomeMessage,
        congratsMessage: course.congratsMessage,
        status: course.status,
      }}
      instructor={ctx.instructor}
      completedLectureIds={ctx.completedLectureIds}
      initialLectureId={lecture}
      canReview={ctx.isEnrolled}
      myReview={ctx.myReview ? { rating: ctx.myReview.rating, comment: ctx.myReview.comment } : null}
      certificateCode={ctx.certificateCode}
      aiEnabled={Boolean(env.openai)}
      isPreviewMode={!ctx.isEnrolled}
    />
  )
}
