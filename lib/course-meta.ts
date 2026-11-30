import type { CourseLevel } from '@/lib/db/schema'

/** Course catalogue constants shared by server and client code (no server imports here). */
export const CATEGORIES = [
  'Development',
  'Design',
  'Video & Film',
  'Content Creation',
  'Music & Audio',
  'Photography',
  'Marketing',
  'Business',
  'Personal Development',
  'Teaching & Academics',
] as const

export const LEVEL_LABELS: Record<CourseLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  all: 'All levels',
}

export type CourseCard = {
  id: string
  slug: string
  title: string
  subtitle: string | null
  category: string | null
  level: CourseLevel
  thumbnailUrl: string | null
  priceAmount: number
  currency: string
  publishedAt: Date | null
  instructorName: string
  lectureCount: number
  rating: number | null
  reviewCount: number
  studentCount: number
}
