import { z } from 'zod'
import { isAllowedMediaUrl, isSafeExternalUrl } from '@/lib/media'

export const LECTURE_TYPES = ['video', 'video_slide', 'article', 'quiz', 'practice_test', 'assignment'] as const
export type LectureType = (typeof LECTURE_TYPES)[number]

const id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/, 'Invalid id')

const mediaUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(isAllowedMediaUrl, 'Media must be uploaded through Grove (or be an existing Grove-hosted file).')

const optionalMediaUrl = z.union([mediaUrl, z.literal(''), z.null()]).optional().transform((v) => v || undefined).optional()

export const quizQuestionSchema = z
  .object({
    id,
    question: z.string().trim().min(1, 'Every question needs text').max(1000),
    options: z.array(z.string().trim().min(1, 'Options cannot be empty').max(500)).min(2).max(6),
    correctIndex: z.number().int().min(0),
  })
  .refine((q) => q.correctIndex < q.options.length, { message: 'Pick a correct answer', path: ['correctIndex'] })

export const resourceSchema = z.object({
  id,
  type: z.enum(['file', 'link', 'code']),
  title: z.string().trim().max(200).default(''),
  url: z.string().trim().max(2048).refine(isSafeExternalUrl, 'Resources must be http(s) links'),
})

export const lectureSchema = z.object({
  id,
  title: z.string().trim().min(1, 'Every lecture needs a title').max(200),
  type: z.enum(LECTURE_TYPES),
  videoUrl: optionalMediaUrl,
  slideUrl: optionalMediaUrl,
  captionUrl: optionalMediaUrl,
  /** Article HTML. Sanitised on the server before it is stored. */
  content: z.string().max(200_000).optional(),
  quizData: z.array(quizQuestionSchema).max(100).optional(),
  resources: z.array(resourceSchema).max(20).default([]),
  isFreePreview: z.boolean().optional().default(false),
  durationSeconds: z.number().int().min(0).max(24 * 3600).optional(),
})

export const sectionSchema = z.object({
  id,
  title: z.string().trim().min(1, 'Every section needs a title').max(200),
  items: z.array(lectureSchema).max(200),
})

export const curriculumSchema = z.array(sectionSchema).max(100)

export type Lecture = z.infer<typeof lectureSchema>
export type Section = z.infer<typeof sectionSchema>
export type Curriculum = z.infer<typeof curriculumSchema>
export type QuizQuestion = z.infer<typeof quizQuestionSchema>
export type Resource = z.infer<typeof resourceSchema>

export function allLectures(curriculum: Curriculum): Lecture[] {
  return curriculum.flatMap((s) => s.items)
}

/** Public outline: titles and types only. Media and quiz answers are stripped unless the lecture is a free preview. */
export type OutlineLecture = Pick<Lecture, 'id' | 'title' | 'type' | 'isFreePreview' | 'durationSeconds'> & {
  previewVideoUrl?: string
}
export type OutlineSection = { id: string; title: string; items: OutlineLecture[] }

export function toPublicOutline(curriculum: Curriculum): OutlineSection[] {
  return curriculum.map((s) => ({
    id: s.id,
    title: s.title,
    items: s.items.map((l) => ({
      id: l.id,
      title: l.title,
      type: l.type,
      isFreePreview: l.isFreePreview,
      durationSeconds: l.durationSeconds,
      previewVideoUrl: l.isFreePreview && (l.type === 'video' || l.type === 'video_slide') ? l.videoUrl : undefined,
    })),
  }))
}

/**
 * Parses curriculum that may come from legacy Supabase rows: `lectures` instead of `items`,
 * stringified JSON, or UI-only fields such as `isOpen`. Invalid lectures are dropped rather than
 * crashing the player.
 */
export function parseStoredCurriculum(raw: unknown): Curriculum {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  if (!Array.isArray(value)) return []
  const sections: Curriculum = []
  for (const s of value) {
    if (!s || typeof s !== 'object') continue
    const rawSection = s as Record<string, unknown>
    const items = (Array.isArray(rawSection.items) ? rawSection.items : Array.isArray(rawSection.lectures) ? rawSection.lectures : []) as unknown[]
    const lectures = items.flatMap((item) => {
      const parsed = lectureSchema.safeParse(item)
      return parsed.success ? [parsed.data] : []
    })
    const section = sectionSchema.safeParse({ id: rawSection.id, title: rawSection.title, items: lectures })
    if (section.success) sections.push(section.data)
  }
  return sections
}
