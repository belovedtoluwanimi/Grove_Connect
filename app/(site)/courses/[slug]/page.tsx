import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { categoryPhoto } from '@/lib/imagery'
import { KineticText, Stagger } from '@/components/motion/primitives'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { Award, CheckCircle2, ClipboardCheck, Clock, FileText, ListChecks, PlayCircle, Presentation, RefreshCw, Share2, Sparkles } from 'lucide-react'
import { getPublicCourse, LEVEL_LABELS, listAlsoBought, listMoreFromInstructor } from '@/lib/services/courses'
import { getActivePlan, getEntitledEnrollment } from '@/lib/services/subscriptions'
import { coursePriceFor } from '@/lib/services/coupons'
import { isWishlisted } from '@/lib/services/wishlist'
import { getCurrentUser } from '@/lib/auth/session'
import { isSafeExternalUrl } from '@/lib/media'
import { SITE } from '@/lib/site'
import { CourseGrid, CourseThumb } from '@/components/course/course-card'
import { MobileBuyBar, PurchasePanel } from '@/components/course/purchase-panel'
import { Avatar, Stars } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'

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

const TYPE_ICON = { video: PlayCircle, video_slide: Presentation, article: FileText, quiz: ListChecks, practice_test: ListChecks, assignment: ClipboardCheck } as const
const TYPE_LABEL = { video: 'Video', video_slide: 'Video + slides', article: 'Reading', quiz: 'Quiz', practice_test: 'Practice test', assignment: 'Assignment' } as const

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    console.error('Course page: optional section unavailable', error)
    return fallback
  }
}

export default async function CoursePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ couponCode?: string; locked?: string }> }) {
  const { slug } = await params
  const { couponCode, locked } = await searchParams
  const data = await load(slug)
  if (!data) notFound()
  const { course, outline, instructor, lectureCount } = data
  if (slug !== course.slug) permanentRedirect(`/courses/${course.slug}${couponCode ? `?couponCode=${encodeURIComponent(couponCode)}` : ''}`)

  const user = await getCurrentUser()
  let access: 'owner' | 'enrolled' | 'none' = 'none'
  let hasPlan = false
  let wishlisted = false
  if (user) {
    if (course.instructorId === user.id || user.role === 'admin') access = 'owner'
    else if (await getEntitledEnrollment(user.id, course.id)) access = 'enrolled'
    ;[hasPlan, wishlisted] = await Promise.all([getActivePlan(user.id).then(Boolean), isWishlisted(user.id, course.id)])
  }
  const [price, alsoBought, moreFromInstructor] = await Promise.all([
    coursePriceFor({ id: course.id, priceAmount: course.priceAmount }, couponCode),
    safe(() => listAlsoBought(course.id, 3), []),
    safe(() => listMoreFromInstructor(instructor.id, course.id, 3), []),
  ])
  const panelPrice = { amount: price.amount, listAmount: price.listAmount, percentOff: price.percentOff, couponCode: price.couponCode, currency: course.currency }
  const couponRejected = Boolean(couponCode && !price.couponCode)
  const alsoBoughtIds = new Set(alsoBought.map((c) => c.id))
  const moreFrom = moreFromInstructor.filter((c) => !alsoBoughtIds.has(c.id))
  const maxBreakdown = Math.max(1, ...data.ratingBreakdown.map((b) => b.count))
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
    offers: { '@type': 'Offer', category: price.amount === 0 ? 'Free' : 'Paid', price: (price.amount / 100).toFixed(2), priceCurrency: course.currency },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', instructor: { '@type': 'Person', name: instructor.fullName } },
    ...(data.rating !== null && data.reviewCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: data.rating, reviewCount: data.reviewCount } } : {}),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className="relative isolate overflow-hidden border-b hairline">
        {/* Atmosphere: the course's own image (or its category photo), blurred into the background. */}
        <Image src={course.thumbnailUrl ?? categoryPhoto(course.category, 1600)} alt="" fill priority sizes="100vw" className="-z-20 scale-125 animate-[kenburns_20s_ease-out_both] object-cover opacity-50 blur-2xl" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,11,10,0.55),var(--color-ink)_92%),radial-gradient(ellipse_at_20%_0%,rgba(60,196,137,0.25),transparent_55%)]" />
        <div className="container-page grid gap-10 pb-12 pt-10 md:pt-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="eyebrow inline-flex animate-rise items-center gap-2 rounded-full border border-white/15 bg-ink/40 px-3 py-1.5 text-grove-300 backdrop-blur">{course.category ?? 'Course'} · {LEVEL_LABELS[course.level]}</p>
            <h1 className="display mt-6 text-display-md drop-shadow-[0_8px_30px_rgba(0,0,0,0.5)]"><KineticText text={course.title} delay={0.1} stagger={0.04} /></h1>
            {course.subtitle && <p className="mt-5 max-w-2xl animate-rise text-lg leading-relaxed text-paper/85 [animation-delay:350ms]">{course.subtitle}</p>}
            <div className="mt-8 flex animate-rise flex-wrap items-center gap-x-6 gap-y-3 text-sm [animation-delay:500ms]">
              <Link href={`/instructors/${instructor.id}`} className="flex items-center gap-2.5 hover:text-grove-300"><Avatar name={instructor.fullName} src={instructor.avatarUrl} size={28} /> {instructor.fullName}</Link>
              <Stars rating={data.rating} count={data.reviewCount} />
              <span className="text-mute tabular">{data.studentCount.toLocaleString()} student{data.studentCount === 1 ? '' : 's'}</span>
              <span className="text-mute">{lectureCount} lessons · {course.language}</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-mute">
              <span className="flex items-center gap-1.5"><RefreshCw aria-hidden className="size-3.5" /> Last updated {new Date(course.updatedAt).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })}</span>
              {data.totalSeconds > 0 && <span className="flex items-center gap-1.5"><Clock aria-hidden className="size-3.5" /> {formatDuration(data.totalSeconds)} of video</span>}
              {course.inSubscription && <span className="flex items-center gap-1.5 text-grove-300"><Sparkles aria-hidden className="size-3.5" /> Included in Grove Plus</span>}
            </div>
            <Stagger className="mt-10 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4" gap={0.08}>
              {[
                { icon: PlayCircle, label: `${lectureCount} lessons`, sub: `${outline.length} section${outline.length === 1 ? '' : 's'}`, tone: 'bg-grove-400 text-ink' },
                { icon: Clock, label: data.totalSeconds > 0 ? formatDuration(data.totalSeconds) : 'Self-paced', sub: data.totalSeconds > 0 ? 'of video' : 'learn anytime', tone: 'bg-sun-400 text-ink' },
                { icon: ListChecks, label: LEVEL_LABELS[course.level], sub: 'level', tone: 'bg-flame-400 text-white' },
                { icon: Award, label: 'Certificate', sub: 'on completion', tone: 'bg-violet-400 text-ink' },
              ].map(({ icon: Icon, label, sub, tone }) => (
                <div key={sub} className="h-full rounded-2xl border border-white/10 bg-ink/50 p-4 backdrop-blur transition-transform duration-300 hover:-translate-y-1">
                  <span className={`flex size-9 items-center justify-center rounded-xl ${tone}`}><Icon aria-hidden className="size-4" /></span>
                  <p className="mt-3 font-semibold leading-tight">{label}</p>
                  <p className="text-xs text-mute">{sub}</p>
                </div>
              ))}
            </Stagger>
            {locked && access === 'none' && <Notice tone="info" className="mt-6 max-w-xl">Enrol in this course to open the lessons. Free preview lessons are marked below.</Notice>}
            {couponRejected && <Notice tone="error" className="mt-6 max-w-xl">The coupon “{couponCode}” isn’t valid for this course (it may have expired).</Notice>}
          </div>
          <aside className="lg:col-span-5 lg:row-span-2">
            <div className="animate-rise overflow-hidden rounded-3xl border border-white/10 bg-coal/90 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)] backdrop-blur [animation-delay:200ms] lg:sticky lg:top-24">
              {course.promoVideoUrl ? (
                <video src={course.promoVideoUrl} poster={course.thumbnailUrl ?? undefined} controls preload="none" playsInline className="aspect-video w-full bg-black" aria-label="Course promo video" />
              ) : (
                <CourseThumb src={course.thumbnailUrl} title={course.title} category={course.category} priority sizes="(min-width: 1024px) 480px, 100vw" />
              )}
              <div className="p-6">
                <PurchasePanel courseId={course.id} slug={course.slug} price={panelPrice} access={access} signedIn={Boolean(user)} inSubscription={course.inSubscription} hasPlan={hasPlan} wishlisted={wishlisted} />
                <ul className="mt-6 space-y-2 border-t hairline pt-5 text-sm text-paper/80">
                  {data.totalSeconds > 0 && <li>{formatDuration(data.totalSeconds)} of on-demand video</li>}
                  <li>{lectureCount} lessons across {outline.length} sections</li>
                  <li>Lifetime access, including updates</li>
                  <li>Save video lessons for offline viewing</li>
                  <li>Certificate of completion</li>
                </ul>
                {user && (
                  <Link href={`/affiliate?course=${encodeURIComponent(course.slug)}`} className="mt-5 flex items-center gap-2 text-sm text-mute hover:text-paper">
                    <Share2 aria-hidden className="size-4" /> Share this course and earn commission
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="container-page grid gap-16 py-14 lg:grid-cols-12">
        <div className="space-y-16 lg:col-span-7">
          {course.objectives.length > 0 && (
            <section aria-labelledby="learn-heading">
              <h2 id="learn-heading" className="display text-3xl"><KineticText text="What you’ll *learn*" onView /></h2>
              <Stagger as="ul" className="mt-6 grid gap-3 sm:grid-cols-2" gap={0.07}>
                {course.objectives.map((o) => (
                  <div key={o} className="flex h-full gap-3 rounded-2xl border border-white/10 bg-gradient-to-br from-grove-500/10 to-transparent p-4 text-paper/90 transition-colors hover:border-grove-400/40">
                    <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-grove-400" />
                    {o}
                  </div>
                ))}
              </Stagger>
            </section>
          )}

          <section aria-labelledby="curriculum-heading">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="curriculum-heading" className="display text-3xl"><KineticText text="Curriculum" onView /></h2>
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
              <h2 id="req-heading" className="display text-3xl"><KineticText text="Before you start" onView /></h2>
              <ul className="mt-6 list-disc space-y-2 pl-5 text-paper/85 marker:text-mute">
                {course.prerequisites.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </section>
          )}

          {course.description && (
            <section aria-labelledby="about-heading">
              <h2 id="about-heading" className="display text-3xl"><KineticText text="About this course" onView /></h2>
              <div className="mt-6 whitespace-pre-line leading-relaxed text-paper/85">{course.description}</div>
            </section>
          )}

          <section aria-labelledby="tutor-heading" className="border-t hairline pt-10">
            <h2 id="tutor-heading" className="eyebrow text-mute">Your instructor</h2>
            <div className="mt-6 flex gap-5">
              <Avatar name={instructor.fullName} src={instructor.avatarUrl} size={72} />
              <div className="min-w-0">
                <Link href={`/instructors/${instructor.id}`} className="display text-2xl hover:text-grove-300">{instructor.fullName}</Link>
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
              <h2 id="reviews-heading" className="display text-3xl"><KineticText text="Student reviews" onView /></h2>
              <Stars rating={data.rating} count={data.reviewCount} />
            </div>
            {data.reviewCount > 0 && (
              <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
                <div className="text-center sm:pr-6">
                  <p className="display text-6xl tabular text-sun-400">{data.rating?.toFixed(1)}</p>
                  <p className="mt-1 text-sm text-mute">Course rating</p>
                </div>
                <ul className="space-y-2" aria-label="Rating breakdown">
                  {data.ratingBreakdown.map((b) => (
                    <li key={b.stars} className="flex items-center gap-3 text-sm">
                      <span className="w-12 shrink-0 tabular text-mute">{b.stars} star{b.stars === 1 ? '' : 's'}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
                        <span className="block h-full rounded-full bg-sun-400" style={{ width: `${(b.count / maxBreakdown) * 100}%` }} />
                      </span>
                      <span className="w-14 shrink-0 text-right tabular text-mute">{Math.round((b.count / data.reviewCount) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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

      {alsoBought.length > 0 && (
        <section aria-labelledby="also-heading" className="container-page border-t hairline py-14">
          <h2 id="also-heading" className="display text-3xl">Students also bought</h2>
          <CourseGrid courses={alsoBought} className="mt-8" />
        </section>
      )}
      {moreFrom.length > 0 && (
        <section aria-labelledby="more-heading" className="container-page border-t hairline py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="more-heading" className="display text-3xl">More from {instructor.fullName}</h2>
            <Link href={`/instructors/${instructor.id}`} className="text-sm text-grove-300 hover:underline">View profile</Link>
          </div>
          <CourseGrid courses={moreFrom} className="mt-8" />
        </section>
      )}

      {access === 'none' && (
        <>
          <div aria-hidden className="h-24 lg:hidden" />
          <MobileBuyBar courseId={course.id} slug={course.slug} price={panelPrice} signedIn={Boolean(user)} title={course.title} />
        </>
      )}
    </>
  )
}
