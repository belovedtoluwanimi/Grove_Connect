import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { CATEGORY_PHOTO, photo } from '@/lib/imagery'
import { Reveal } from '@/components/motion/primitives'
import { Sparkles } from 'lucide-react'
import { CATEGORIES, LEVEL_LABELS, listPublishedCourses, type CatalogQuery } from '@/lib/services/courses'
import { CourseGrid } from '@/components/course/course-card'
import { EmptyState } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'
import { SearchBox } from '@/components/site/search-box'

export const metadata: Metadata = {
  title: 'All courses',
  description: 'Practical courses in video, design, code, content creation and business, taught by working creators and priced in naira.',
  alternates: { canonical: '/courses' },
}

type Params = { q?: string; category?: string; level?: string; price?: string; plus?: string; sort?: string }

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
    plus: params.plus === '1',
    sort: (['newest', 'popular', 'rating', 'price_low'] as const).find((s) => s === params.sort),
  }
  const courses = await listPublishedCourses(query)
  const activeCategory = (CATEGORIES as readonly string[]).includes(params.category ?? '') ? (params.category as (typeof CATEGORIES)[number]) : null
  const filtering = Boolean(params.q || params.category || params.level || params.price || params.plus)

  return (
    <>
      <section className="relative isolate overflow-hidden border-b hairline">
        <PageGlow palette="grove" />
        {activeCategory ? (
          <>
            <Image key={activeCategory} src={photo(CATEGORY_PHOTO[activeCategory], 1800)} alt="" fill priority sizes="100vw" className="-z-20 animate-[kenburns_18s_ease-out_both] object-cover" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--color-ink)_30%,rgba(10,11,10,0.75)_60%,rgba(10,11,10,0.35))]" />
            <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-ink" />
          </>
        ) : (
          <div aria-hidden className="pointer-events-none absolute right-[-4%] top-10 -z-10 hidden w-[42%] rotate-[-6deg] grid-cols-2 gap-4 opacity-90 lg:grid">
            {(['codingTogether', 'swatches', 'portraitWoman', 'editTimeline'] as const).map((key, i) => (
              <Reveal key={key} delay={0.15 + i * 0.12} className={i % 2 ? 'translate-y-12' : ''}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-3xl ring-1 ring-white/10 shadow-2xl shadow-black/60">
                  <Image src={photo(key, 600)} alt="" fill sizes="20vw" priority={i < 2} className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent" />
                </div>
              </Reveal>
            ))}
            <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-ink" />
          </div>
        )}
        <div className="container-page pb-10 pt-14 md:pt-20">
          <p className="eyebrow text-grove-300">{activeCategory ?? 'All courses'}</p>
          <h1 className="display mt-6 max-w-3xl text-display-lg">{activeCategory ? <KineticText key={activeCategory} text={`Learn *${activeCategory}.*`} delay={0.1} /> : <KineticText text="Learn the craft *behind the work.*" delay={0.1} />}</h1>
          <p className="mt-6 max-w-xl text-lg text-mute">Structured courses from people who do the work. Preview for free, pay in naira, keep lifetime access.</p>
          <Link href={params.plus === '1' ? '/plus' : '/courses?plus=1'} className="mt-4 inline-flex items-center gap-2 text-sm text-grove-300 underline-offset-4 hover:underline">
            <Sparkles aria-hidden className="size-4" /> {params.plus === '1' ? 'Showing courses included in Grove Plus — see plans' : 'Browse courses included in Grove Plus'}
          </Link>
          <SearchBox variant="page" defaultValue={params.q} placeholder="Search by skill, topic or instructor" hidden={{ category: params.category, plus: params.plus }} className="mt-10 max-w-2xl" />
        </div>
        <nav aria-label="Categories" className="container-page no-scrollbar overflow-x-auto pb-4">
          <ul className="flex min-w-max gap-2">
            <li><Link href={href(params, { category: undefined })} aria-current={!params.category ? 'page' : undefined} className={cn('inline-flex h-9 items-center rounded-full border px-4 text-sm', !params.category ? 'border-paper bg-paper text-ink' : 'hairline text-paper/80 hover:text-paper')}>All</Link></li>
            {CATEGORIES.map((c) => (
              <li key={c}>
                <Link href={href(params, { category: c })} aria-current={params.category === c ? 'page' : undefined} className={cn('group inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm transition-colors', params.category === c ? 'border-paper bg-paper text-ink' : 'border-white/15 bg-ink/40 text-paper/85 backdrop-blur hover:border-white/40 hover:text-paper')}>
                  <span className="relative size-7 overflow-hidden rounded-full">
                    <Image src={photo(CATEGORY_PHOTO[c], 96, 96)} alt="" fill sizes="28px" className="object-cover transition-transform duration-500 group-hover:scale-125" />
                  </span>
                  {c}
                </Link>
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
          <FilterSelect name="plus" label="Access" value={params.plus} options={[['1', 'Included in Grove Plus']]} allLabel="All courses" />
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
