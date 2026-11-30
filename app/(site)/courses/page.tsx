import type { Metadata } from 'next'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { CATEGORIES, LEVEL_LABELS, listPublishedCourses, type CatalogQuery } from '@/lib/services/courses'
import { CourseGrid } from '@/components/course/course-card'
import { EmptyState } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'
import { inputClass } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = {
  title: 'Grove Academy — courses',
  description: 'Practical courses in video, design, code, content creation and business, taught by working creators and priced in naira.',
  alternates: { canonical: '/courses' },
}

type Params = { q?: string; category?: string; level?: string; price?: string; sort?: string }

function href(current: Params, patch: Partial<Params>) {
  const next = { ...current, ...patch }
  const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString()
  return `/courses${qs ? `?${qs}` : ''}`
}

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const query: CatalogQuery = {
    q: params.q,
    category: params.category,
    level: params.level,
    price: params.price === 'free' || params.price === 'paid' ? params.price : undefined,
    sort: (['newest', 'popular', 'rating', 'price_low'] as const).find((s) => s === params.sort),
  }
  const courses = await listPublishedCourses(query)
  const filtering = Boolean(params.q || params.category || params.level || params.price)

  return (
    <>
      <section className="relative isolate border-b hairline">
        <PageGlow palette="grove" />
        <div className="container-page pb-10 pt-14 md:pt-20">
          <p className="eyebrow text-grove-300">Grove Academy</p>
          <h1 className="display mt-6 max-w-3xl text-display-lg"><KineticText text="Learn the craft *behind the work.*" delay={0.1} /></h1>
          <p className="mt-6 max-w-xl text-lg text-mute">Structured courses from working creators. Preview for free, pay in naira, keep lifetime access.</p>
          <form action="/courses" role="search" className="mt-10 flex max-w-2xl gap-2">
            {params.category && <input type="hidden" name="category" value={params.category} />}
            <label htmlFor="course-search" className="sr-only">Search courses</label>
            <div className="relative flex-1">
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" />
              <input id="course-search" name="q" type="search" defaultValue={params.q} placeholder="Search by skill, topic or tutor" className={cn(inputClass, 'h-12 pl-10')} />
            </div>
            <button type="submit" className="h-12 bg-paper px-5 text-sm font-medium text-ink hover:bg-paper-2">Search</button>
          </form>
        </div>
        <nav aria-label="Categories" className="container-page no-scrollbar overflow-x-auto pb-4">
          <ul className="flex min-w-max gap-2">
            <li><Link href={href(params, { category: undefined })} aria-current={!params.category ? 'page' : undefined} className={cn('inline-block border px-3 py-1.5 text-sm', !params.category ? 'border-paper bg-paper text-ink' : 'hairline text-paper/80 hover:text-paper')}>All</Link></li>
            {CATEGORIES.map((c) => (
              <li key={c}>
                <Link href={href(params, { category: c })} aria-current={params.category === c ? 'page' : undefined} className={cn('inline-block border px-3 py-1.5 text-sm', params.category === c ? 'border-paper bg-paper text-ink' : 'hairline text-paper/80 hover:text-paper')}>{c}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <section className="container-page py-10 md:py-14">
        <form action="/courses" className="flex flex-wrap items-end gap-3 border-b hairline pb-6">
          {params.q && <input type="hidden" name="q" value={params.q} />}
          {params.category && <input type="hidden" name="category" value={params.category} />}
          <FilterSelect name="level" label="Level" value={params.level} options={Object.entries(LEVEL_LABELS)} />
          <FilterSelect name="price" label="Price" value={params.price} options={[['free', 'Free'], ['paid', 'Paid']]} />
          <FilterSelect name="sort" label="Sort" value={params.sort} options={[['newest', 'Newest'], ['popular', 'Most students'], ['rating', 'Highest rated'], ['price_low', 'Price: low to high']]} allLabel="Newest" />
          <button type="submit" className="h-10 border border-current/25 px-4 text-sm hover:border-current/60">Apply</button>
          <p className="ml-auto text-sm text-mute" aria-live="polite">{courses.length} course{courses.length === 1 ? '' : 's'}</p>
        </form>

        {courses.length > 0 ? (
          <CourseGrid courses={courses} className="mt-10" />
        ) : (
          <EmptyState
            className="mt-10"
            title={filtering ? 'No courses match those filters' : 'New courses are on the way'}
            action={filtering ? <ButtonLink href="/courses" variant="outline">Clear filters</ButtonLink> : <ButtonLink href="/teach">Teach the first one</ButtonLink>}
          >
            {filtering ? 'Try a broader search or another category.' : 'Our first courses are being reviewed. Check back soon — or share what you know.'}
          </EmptyState>
        )}
      </section>
    </>
  )
}

function FilterSelect({ name, label, value, options, allLabel = 'Any' }: { name: string; label: string; value?: string; options: [string, string][]; allLabel?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-mute">
      {label}
      <select name={name} defaultValue={value ?? ''} className="h-10 min-w-36 border border-current/20 bg-ink px-3 text-sm text-paper">
        <option value="">{allLabel}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}
