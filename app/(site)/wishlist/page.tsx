import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth/session'
import { listWishlist } from '@/lib/services/wishlist'
import { PageHeader } from '@/components/app/page-header'
import { CourseGrid } from '@/components/course/course-card'
import { EmptyState } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Wishlist', robots: { index: false } }

export default async function WishlistPage() {
  const user = await requireUser('/wishlist')
  const courses = await listWishlist(user.id)
  return (
    <div className="container-page pb-24">
      <PageHeader eyebrow="My learning" title="Wishlist" description="Courses you’ve saved for later. We’ll let you know when one goes on sale." actions={<ButtonLink href="/courses" variant="outline">Browse courses</ButtonLink>} />
      {courses.length > 0 ? (
        <CourseGrid courses={courses} className="mt-10" />
      ) : (
        <EmptyState className="mt-10" title="Your wishlist is empty" action={<ButtonLink href="/courses">Find a course</ButtonLink>}>
          Tap the heart on any course page to save it here.
        </EmptyState>
      )}
    </div>
  )
}
