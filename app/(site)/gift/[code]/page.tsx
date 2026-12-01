import type { Metadata } from 'next'
import Link from 'next/link'
import { Gift } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth/session'
import { getGift } from '@/lib/services/orders'
import { CourseThumb } from '@/components/course/course-card'
import { RedeemGiftButton } from '@/components/course/redeem-gift'
import { ButtonLink, buttonClass } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/misc'

export const metadata: Metadata = { title: 'Your gift', robots: { index: false } }

export default async function RedeemGiftPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const [gift, user] = await Promise.all([getGift(code), getCurrentUser()])

  if (!gift || gift.orderStatus !== 'paid') {
    return (
      <div className="container-page pb-24 pt-14">
        <EmptyState title="This gift link isn’t valid" action={<ButtonLink href="/courses">Browse courses</ButtonLink>}>
          Check the link in your email, or ask the sender to contact support.
        </EmptyState>
      </div>
    )
  }

  const redeemedByMe = Boolean(user && gift.gift.redeemedBy === user.id)
  const redeemedByOther = Boolean(gift.gift.redeemedBy && !redeemedByMe)

  return (
    <section className="container-page grid gap-12 pb-24 pt-14 md:pt-20 lg:grid-cols-12 lg:items-center">
      <div className="lg:col-span-6">
        <p className="eyebrow flex items-center gap-2 text-sun-400"><Gift aria-hidden className="size-4" /> A gift for you</p>
        <h1 className="display mt-6 text-display-md">
          {gift.gift.recipientName ? `${gift.gift.recipientName}, ` : ''}{gift.senderName || 'Someone'} sent you “{gift.courseTitle}”.
        </h1>
        {gift.gift.message && <blockquote className="mt-6 border-l-2 border-sun-400 pl-4 text-lg italic text-paper/85">“{gift.gift.message}”</blockquote>}
        <div className="mt-10">
          {redeemedByMe ? (
            <ButtonLink href={`/learn/${gift.courseSlug}`} size="lg">Continue learning</ButtonLink>
          ) : redeemedByOther ? (
            <p className="text-mute">This gift has already been redeemed. If that wasn’t you, contact support.</p>
          ) : user ? (
            <>
              <RedeemGiftButton code={gift.gift.code} />
              <p className="mt-3 text-sm text-mute">The course will be added to {user.email}.</p>
            </>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Link href={`/signup?next=${encodeURIComponent(`/gift/${gift.gift.code}`)}`} className={buttonClass('primary', 'lg')}>Create a free account</Link>
              <Link href={`/login?next=${encodeURIComponent(`/gift/${gift.gift.code}`)}`} className={buttonClass('outline', 'lg')}>Sign in</Link>
            </div>
          )}
        </div>
      </div>
      <div className="lg:col-span-5 lg:col-start-8">
        <Link href={`/courses/${gift.courseSlug}`} className="group block overflow-hidden border hairline bg-coal">
          <CourseThumb src={gift.thumbnailUrl} title={gift.courseTitle} sizes="(min-width: 1024px) 420px, 100vw" />
          <p className="display p-5 text-xl group-hover:text-grove-300">{gift.courseTitle}</p>
        </Link>
      </div>
    </section>
  )
}
