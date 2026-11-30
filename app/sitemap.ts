import type { MetadataRoute } from 'next'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { courses } from '@/lib/db/schema'
import { SITE } from '@/lib/site'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', '/courses', '/teach', '/about', '/community', '/mentorship', '/careers', '/contact', '/privacy', '/terms'].map((path) => ({
    url: `${SITE.url}${path}`,
    changeFrequency: path === '/courses' || path === '' ? ('daily' as const) : ('monthly' as const),
    priority: path === '' ? 1 : path === '/courses' ? 0.9 : 0.6,
  }))
  let coursePages: MetadataRoute.Sitemap = []
  try {
    const rows = await db.select({ slug: courses.slug, updatedAt: courses.updatedAt }).from(courses).where(eq(courses.status, 'published'))
    coursePages = rows.map((c) => ({ url: `${SITE.url}/courses/${c.slug}`, lastModified: c.updatedAt, changeFrequency: 'weekly', priority: 0.8 }))
  } catch (error) {
    console.error('Sitemap: courses unavailable', error)
  }
  return [...pages, ...coursePages]
}
