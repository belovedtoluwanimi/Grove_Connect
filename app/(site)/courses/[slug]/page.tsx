import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { and, eq } from 'drizzle-orm'
import { CheckCircle2, FileText, ListChecks, PlayCircle, Presentation } from 'lucide-react'
import { db } from '@/lib/db'
import { enrollments } from '@/lib/db/schema'
import { getPublicCourse, LEVEL_LABELS } from '@/lib/services/courses'
import { getCurrentUser } from '@/lib/auth/session'
import { formatPrice } from '@/lib/money'
import { isSafeExternalUrl } from '@/lib/media'
import { SITE } from '@/lib/site'
import { CourseThumb } from '@/components/course/course-card'
import { PurchasePanel } from '@/components/course/purchase-panel'
import { Avatar, Stars } from '@/components/ui/misc'

const load = cache((slug: string) => getPublicCourse(slug))

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const data = await load(slug)
  if (!data) return { title: 'Course not found', robots: { index: false } }
  const { course } = data
  const description = course.subtitle ?? course.description?.slice(0, 160) ?? SITE.description
  return {
    title: course.title,
    description,
    alternates: { canonical: `/courses/${course.slug}` },
    openGraph: { type: 'website', title: course.title, description, url: `/courses/${course.slug}`, images: course.thumbnailUrl ? [{ url: course.thumbnailUrl }] : undefined },
    twitter: { card: 'summary_large_image', title: course.title, description, images: course.thumbnailUrl ? [course.thumbnailUrl] : undefined },
  }
}

const TYPE_ICON = { video: PlayCircle, video_slide: Presentation, article: FileText, quiz: ListChecks, practice_test: ListChecks } as const
const TYPE_LABEL = { video: 'Video', video_slide: 'Video + slides', article: 'Reading', quiz: 'Quiz', practice_test: 'Practice test' } as const

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await load(slug)
  if (!data) notFound()
  const { course, outline, instructor, lectureCount } = data
  if (slug !== course.slug) permanentRedirect(`/courses/${course.slug}`)

  const user = await getCurrentUser()
  let access: 'owner' | 'enrolled' | 'none' = 'none'
  if (user) {
    if (course.instructorId === user.id || user.role === 'admin') access = 'owner'
    else {
      const [e] = await db.select({ id: enrollments.id }).from(enrollments).where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id)))
      if (e) access = 'enrolled'
    }
  }
  const socials = [
    ['Website', instructor.website],
    ['YouTube', instructor.socialYoutube],
    ['LinkedIn', instructor.socialLinkedin],
    ['X / Twitter', instructor.socialTwitter && (instructor.socialTwitter.startsWith('http') ? instructor.socialTwitter : `https://x.com/${instructor.socialTwitter.replace(/^@/, '')}`)],
    ['Instagram', instructor.socialInstagram && (instructor.socialInstagram.startsWith('http') ? instructor.socialInstagram : `https://instagram.com/${instructor.socialInstagram.replace(/^@/, '')}`)],
  ].filter((s): s is [string, string] => typeof s[1] === 'string' && isSafeExternalUrl(s[1]))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.subtitle ?? course.description ?? '',
    url: `${SITE.url}/courses/${course.slug}`,
    inLanguage: course.language,
    provider: { '@type': 'Organization', name: SITE.name, sameAs: SITE.url },
    offers: { '@type': 'Offer', category: course.priceAmount === 0 ? 'Free' : 'Paid', price: (course.priceAmount / 100).toFixed(2), priceCurrency: course.currency },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', instructor: { '@type': 'Person', name: instructor.fullName } },
    ...(data.rating !== null && data.reviewCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: data.rating, reviewCount: data.reviewCount } } : {}),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className="border-b hairline">
        <div className="container-page grid gap-10 pb-12 pt-10 md:pt-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="eyebrow text-grove-300">{course.category ?? 'Grove Academy'} · {LEVEL_LABELS[course.level]}</p>
            <h1 className="display mt-5 text-display-md">{course.title}</h1>
            {course.subtitle && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-paper/80">{course.subtitle}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span className="flex items-center gap-2.5"><Avatar name={instructor.fullName} src={instructor.avatarUrl} size={28} /> {instructor.fullName}</span>
              <Stars rating={data.rating} count={data.reviewCount} />
              <span className="text-mute tabular">{data.studentCount.toLocaleString()} student{data.studentCount === 1 ? '' : 's'}</span>
              <span className="text-mute">{lectureCount} lessons · {course.language}</span>
            </div>
          </div>
          <aside className="lg:col-span-5 lg:row-span-2">
            <div className="border hairline bg-coal lg:sticky lg:top-24">
              {course.promoVideoUrl ? (
                <video src={course.promoVideoUrl} poster={course.thumbnailUrl ?? undefined} controls preload="none" playsInline className="aspect-video w-full bg-black" aria-label="Course promo video" />
              ) : (
                <CourseThumb src={course.thumbnailUrl} title={course.title} category={course.category} priority sizes="(min-width: 1024px) 480px, 100vw" />
              )}
              <div className="p-6">
                <PurchasePanel courseId={course.id} slug={course.slug} priceLabel={formatPrice(course.priceAmount, course.currency)} isFree={course.priceAmount === 0} access={access} signedIn={Boolean(user)} />
                <ul className="mt-6 space-y-2 border-t hairline pt-5 text-sm text-paper/80">
                  <li>{lectureCount} lessons across {outline.length} sections</li>
                  <li>Lifetime access, including updates</li>
                  <li>Save video lessons for offline viewing</li>
                  <li>Certificate of completion</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="container-page grid gap-16 py-14 lg:grid-cols-12">
        <div className="space-y-16 lg:col-span-7">
          {course.objectives.length > 0 && (
            <section aria-labelledby="learn-heading">
              <h2 id="learn-heading" className="display text-3xl">What you’ll learn</h2>
              <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {course.objectives.map((o) => (
                  <li key={o} className="flex gap-3 text-paper/85"><CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-grove-400" />{o}</li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="curriculum-heading">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="curriculum-heading" className="display text-3xl">Curriculum</h2>
              <p className="text-sm text-mute">{outline.length} sections · {lectureCount} lessons</p>
            </div>
            <div className="mt-6 border-t hairline">
              {outline.map((section, i) => (
                <details key={section.id} className="group border-b hairline" open={i === 0}>
                  <summary className="flex list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                    <span className="font-medium"><span className="mr-3 text-mute tabular">{String(i + 1).padStart(2, '0')}</span>{section.title}</span>
                    <span className="shrink-0 text-xs text-mute">{section.items.length} lessons</span>
                  </summary>
                  <ul className="pb-4">
                    {section.items.map((item) => {
                      const Icon = TYPE_ICON[item.type]
                      return (
                        <li key={item.id} className="py-2 pl-9 text-sm">
                          <div className="flex items-center gap-3">
                            <Icon aria-hidden className="size-4 shrink-0 text-mute" />
                            <span className="flex-1 text-paper/85">{item.title}</span>
                            <span className="sr-only">{TYPE_LABEL[item.type]}</span>
                            {item.isFreePreview && <span className="eyebrow text-[0.65rem] text-grove-300">Free preview</span>}
                          </div>
                          {item.previewVideoUrl && (
                            <details className="mt-2">
                              <summary className="cursor-pointer text-xs text-grove-300 underline underline-offset-4">Watch preview</summary>
                              <video src={item.previewVideoUrl} controls preload="none" playsInline className="mt-3 aspect-video w-full bg-black" />
                            </details>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </details>
              ))}
            </div>
          </section>

          {course.prerequisites.length > 0 && (
            <section aria-labelledby="req-heading">
              <h2 id="req-heading" className="display text-3xl">Before you start</h2>
              <ul className="mt-6 list-disc space-y-2 pl-5 text-paper/85 marker:text-mute">
                {course.prerequisites.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </section>
          )}

          {course.description && (
            <section aria-labelledby="about-heading">
              <h2 id="about-heading" className="display text-3xl">About this course</h2>
              <div className="mt-6 whitespace-pre-line leading-relaxed text-paper/85">{course.description}</div>
            </section>
          )}

          <section aria-labelledby="tutor-heading" className="border-t hairline pt-10">
            <h2 id="tutor-heading" className="eyebrow text-mute">Your tutor</h2>
            <div className="mt-6 flex gap-5">
              <Avatar name={instructor.fullName} src={instructor.avatarUrl} size={72} />
              <div className="min-w-0">
                <p className="display text-2xl">{instructor.fullName}</p>
                {instructor.headline && <p className="text-mute">{instructor.headline}</p>}
                {instructor.bio && <p className="mt-4 whitespace-pre-line leading-relaxed text-paper/80">{instructor.bio}</p>}
                {socials.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-4 text-sm">
                    {socials.map(([label, url]) => (
                      <li key={label}><a href={url} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-current/30 underline-offset-4 hover:decoration-current">{label}</a></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section aria-labelledby="reviews-heading">
            <div className="flex items-baseline justify-between">
              <h2 id="reviews-heading" className="display text-3xl">Student reviews</h2>
              <Stars rating={data.rating} count={data.reviewCount} />
            </div>
            {data.reviews.length === 0 ? (
              <p className="mt-6 text-mute">No reviews yet. Students can review once they’ve enrolled.</p>
            ) : (
              <ul className="mt-6 divide-y divide-current/10 border-y hairline">
                {data.reviews.map((r) => (
                  <li key={r.id} className="py-6">
                    <div className="flex items-center gap-3">
                      <Avatar name={r.authorName} src={r.authorAvatar} size={32} />
                      <div>
                        <p className="text-sm font-medium">{r.authorName}</p>
                        <Stars rating={r.rating} className="text-xs" />
                      </div>
                      <time dateTime={r.createdAt.toISOString()} className="ml-auto text-xs text-mute">{r.createdAt.toLocaleDateString('en-NG', { month: 'short', year: 'numeric' })}</time>
                    </div>
                    {r.comment && <p className="mt-3 leading-relaxed text-paper/85">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
