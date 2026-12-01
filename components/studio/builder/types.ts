import type { CourseLevel } from '@/lib/db/schema'
import type { Curriculum, Lecture, Section, QuizQuestion, Resource } from '@/lib/validation/curriculum'

export type BuilderData = {
  title: string
  subtitle: string
  description: string
  language: string
  category: string
  primaryTopic: string
  level: CourseLevel
  thumbnailUrl: string | null
  promoVideoUrl: string | null
  priceAmount: number
  inSubscription: boolean
  objectives: string[]
  prerequisites: string[]
  curriculum: Curriculum
  welcomeMessage: string
  congratsMessage: string
}

export type { Curriculum, Lecture, Section, QuizQuestion, Resource }

/** Ids must match /^[A-Za-z0-9_-]+$/ (see curriculumSchema). */
export function newId(prefix: string) {
  const raw = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)
  return `${prefix}_${raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 20)}`
}
