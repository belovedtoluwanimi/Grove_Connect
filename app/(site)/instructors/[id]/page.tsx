import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { getInstructorProfile } from '@/lib/services/courses'
import { isSafeExternalUrl } from '@/lib/media'
import { SITE } from '@/lib/site'
import { CourseGrid } from '@/components/course/course-card'
import { Avatar, Stars } from '@/components/ui/misc'

const load = cache((id: string) => getInstructorProfile(id))

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const profile = await load(id)
  if (!profile) return { title: 'Instructor not found', robots: { index: false } }
  const description = profile.user.headline ?? `Courses by ${profile.user.fullName} on ${SITE.name}.`
  return { title: profile.user.fullName, description, alternates: { canonical: `/instructors/${id}` } }
}

function handleUrl(value: string | null, base: string) {
  if (!value) return null
  return value.startsWith('http') ? value : `${base}${value.replace(/^@/, '')}`
}

export default async function InstructorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const profile = await load(id)
  if (!profile) notFound()
  const { user } = profile
  const socials = [
    ['Website', user.website],
    ['YouTube', user.socialYoutube],
    ['LinkedIn', user.socialLinkedin],
    ['X / Twitter', handleUrl(user.socialTwitter, 'https://x.com/')],
    ['Instagram', handleUrl(user.socialInstagram, 'https://instagram.com/')],
  ].filter((s): s is [string, string] => typeof s[1] === 'string' && isSafeExternalUrl(s[1]))

  const jsonLd = { '@context': 'https://schema.org', '@type': 'Person', name: user.fullName, description: user.headline ?? undefined, url: `${SITE.url}/instructors/${user.id}`, sameAs: socials.map(([, url]) => url) }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className="border-b hairline">
        <div className="container-page grid gap-10 pb-12 pt-12 md:grid-cols-12 md:pt-16">
          <div className="md:col-span-8">
            <p className="eyebrow text-grove-300">Instructor</p>
            <h1 className="display mt-5 text-display-md">{user.fullName}</h1>
            {user.headline && <p className="mt-3 text-lg text-paper/80">{user.headline}</p>}
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
              <div><dt className="eyebrow text-xs text-mute">Students</dt><dd className="display mt-1 text-3xl tabular">{profile.students.toLocaleString()}</dd></div>
              <div><dt className="eyebrow text-xs text-mute">Reviews</dt><dd className="display mt-1 text-3xl tabular">{profile.reviewCount.toLocaleString()}</dd></div>
              <div><dt className="eyebrow text-xs text-mute">Courses</dt><dd className="display mt-1 text-3xl tabular">{profile.courses.length}</dd></div>
              <div><dt className="eyebrow text-xs text-mute">Rating</dt><dd className="mt-2"><Stars rating={profile.rating} className="text-xl" /></dd></div>
            </dl>
            {user.bio && (
              <div className="mt-10 max-w-2xl">
                <h2 className="eyebrow text-mute">About me</h2>
                <p className="mt-4 whitespace-pre-line leading-relaxed text-paper/85">{user.bio}</p>
              </div>
            )}
          </div>
          <div className="flex flex-col items-start gap-6 md:col-span-4 md:items-center">
            <Avatar name={user.fullName} src={user.avatarUrl} size={160} />
            {socials.length > 0 && (
              <ul className="flex w-full flex-col gap-2 md:max-w-56">
                {socials.map(([label, url]) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="block border hairline px-4 py-2 text-center text-sm hover:border-current/50">{label}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
      <section aria-labelledby="courses-heading" className="container-page py-14">
        <h2 id="courses-heading" className="display text-3xl">My courses ({profile.courses.length})</h2>
        <CourseGrid courses={profile.courses} className="mt-8" />
      </section>
    </>
  )
}
