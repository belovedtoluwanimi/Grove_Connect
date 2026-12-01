import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Gift } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth/session'
import { getPublicCourse } from '@/lib/services/courses'
import { coursePriceFor } from '@/lib/services/coupons'
import { formatPrice } from '@/lib/money'
import { CourseThumb } from '@/components/course/course-card'
import { GiftForm } from '@/components/course/gift-form'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

export const metadata: Metadata = { title: 'Gift a course', robots: { index: false } }

export default async function GiftCoursePage({ searchParams }: { searchParams: Promise<{ course?: string; couponCode?: string }> }) {
  const { course: slug, couponCode } = await searchParams
  if (!slug) notFound()
  const data = await getPublicCourse(slug)
  if (!data) notFound()
  const { course, instructor } = data
  const user = await getCurrentUser()
  const price = await coursePriceFor({ id: course.id, priceAmount: course.priceAmount }, couponCode)
  const here = `/gift?course=${encodeURIComponent(course.slug)}${couponCode ? `&couponCode=${encodeURIComponent(couponCode)}` : ''}`

  return (
    <section className="container-page grid gap-12 pb-24 pt-14 md:pt-20 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <p className="eyebrow flex items-center gap-2 text-grove-300"><Gift aria-hidden className="size-4" /> Gift a course</p>
        <h1 className="display mt-6 text-display-md">Give the gift of a new skill.</h1>
        <p className="mt-5 text-lg text-paper/80">They get lifetime access, a certificate when they finish, and your message in their inbox.</p>
        <div className="mt-10 border hairline bg-coal">
          <CourseThumb src={course.thumbnailUrl} title={course.title} category={course.category} sizes="(min-width: 1024px) 420px, 100vw" />
          <div className="p-5">
            <Link href={`/courses/${course.slug}`} className="display text-xl hover:text-grove-300">{course.title}</Link>
            <p className="mt-1 text-sm text-mute">{instructor.fullName}</p>
            <p className="mt-4 flex items-baseline gap-3">
              <span className="display text-3xl tabular">{formatPrice(price.amount, course.currency)}</span>
              {price.percentOff > 0 && <s className="text-mute tabular">{formatPrice(price.listAmount, course.currency)}</s>}
            </p>
          </div>
        </div>
      </div>
      <div className="lg:col-span-6 lg:col-start-7">
        {price.amount === 0 ? (
          <Notice tone="info">This course is free — just share the link with your friend: <Link href={`/courses/${course.slug}`} className="underline">{course.title}</Link>.</Notice>
        ) : user ? (
          <GiftForm courseId={course.id} couponCode={price.couponCode} priceLabel={formatPrice(price.amount, course.currency)} />
        ) : (
          <div className="border hairline bg-coal p-8">
            <p className="display text-2xl">Sign in to send a gift</p>
            <p className="mt-2 text-mute">You’ll need an account so we can send you the receipt.</p>
            <Link href={`/login?next=${encodeURIComponent(here)}`} className={buttonClass('primary', 'lg', 'mt-6')}>Sign in to continue</Link>
          </div>
        )}
      </div>
    </section>
  )
}
