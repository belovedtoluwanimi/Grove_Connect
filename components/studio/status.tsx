import { Badge } from '@/components/ui/misc'
import type { CourseStatus } from '@/lib/db/schema'

export const STATUS_LABEL: Record<CourseStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  published: 'Published',
  rejected: 'Changes requested',
  archived: 'Unpublished',
}

const TONE: Record<CourseStatus, 'neutral' | 'grove' | 'sun' | 'danger'> = {
  draft: 'neutral',
  in_review: 'sun',
  published: 'grove',
  rejected: 'danger',
  archived: 'neutral',
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge>
}
