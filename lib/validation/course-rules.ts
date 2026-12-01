/**
 * Pure submission rules shared by the server (submitForReview) and the course builder's live
 * checklist. No database or Node-only imports here.
 */

export const SUBMISSION_RULES = { minObjectives: 4, minPrerequisites: 1, minSections: 2, minLectures: 5 }

type RuleLecture = { title: string; type: string; videoUrl?: string | null; content?: string | null; quizData?: unknown[] | null }
type RuleSection = { items: RuleLecture[] }

export type RuleCourse = {
  title?: string | null
  subtitle?: string | null
  description?: string | null
  category?: string | null
  thumbnailUrl?: string | null
  objectives: string[]
  prerequisites: string[]
  curriculum: RuleSection[]
}

/** Default text extraction: strip tags. The server passes a sanitiser-backed extractor. */
export function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')
}

/** Hard requirements: submission is blocked until all are met. */
export function submissionProblems(course: RuleCourse, textOf: (html: string) => string = stripTags): string[] {
  const problems: string[] = []
  const curriculum = course.curriculum
  const lectures = curriculum.flatMap((s) => s.items)
  if (!course.title?.trim()) problems.push('Add a course title.')
  if (!course.subtitle?.trim()) problems.push('Add a subtitle.')
  if (!course.description || course.description.trim().length < 100) problems.push('Write a description of at least 100 characters.')
  if (!course.category) problems.push('Choose a category.')
  if (!course.thumbnailUrl) problems.push('Upload a course image.')
  if (course.objectives.filter((o) => o.trim()).length < SUBMISSION_RULES.minObjectives) problems.push(`List at least ${SUBMISSION_RULES.minObjectives} learning objectives.`)
  if (course.prerequisites.filter((p) => p.trim()).length < SUBMISSION_RULES.minPrerequisites) problems.push('List at least one requirement or prerequisite.')
  if (curriculum.length < SUBMISSION_RULES.minSections) problems.push(`Organise the curriculum into at least ${SUBMISSION_RULES.minSections} sections.`)
  if (lectures.length < SUBMISSION_RULES.minLectures) problems.push(`Add at least ${SUBMISSION_RULES.minLectures} lectures.`)
  for (const l of lectures) {
    const name = l.title?.trim() || 'Untitled lecture'
    if ((l.type === 'video' || l.type === 'video_slide') && !l.videoUrl) problems.push(`Lecture “${name}” needs a video.`)
    if (l.type === 'article' && !textOf(l.content ?? '').trim()) problems.push(`Lecture “${name}” needs article content.`)
    if (l.type === 'assignment' && !textOf(l.content ?? '').trim()) problems.push(`Assignment “${name}” needs instructions.`)
    if ((l.type === 'quiz' || l.type === 'practice_test') && !l.quizData?.length) problems.push(`Quiz “${name}” needs at least one question.`)
  }
  return problems
}
