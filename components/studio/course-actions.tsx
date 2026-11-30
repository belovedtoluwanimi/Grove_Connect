'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import type { CourseStatus } from '@/lib/db/schema'
import type { ActionResult } from '@/lib/services/errors'
import { archiveCourseAction, deleteCourseAction, submitCourseAction, withdrawCourseAction } from '@/app/actions/studio'
import { Notice } from '@/components/ui/notice'
import { cn } from '@/lib/cn'

const btn = 'inline-flex min-h-10 items-center px-3 text-sm text-paper/80 hover:text-paper disabled:opacity-50'

export function CourseActions({ id, slug, status, hasStudents, className }: { id: string; slug: string; status: CourseStatus; hasStudents: boolean; className?: string }) {
  const [pending, start] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  function run(fn: () => Promise<ActionResult>) {
    setResult(null)
    start(async () => setResult(await fn()))
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div className="-ml-3 flex flex-wrap items-center">
        {status !== 'in_review' && (
          <Link href={`/studio/courses/${id}/edit`} className={btn}>
            Edit
          </Link>
        )}
        {status === 'published' && (
          <Link href={`/courses/${slug}`} className={btn}>
            View live
          </Link>
        )}
        {(status === 'draft' || status === 'rejected') && (
          <button type="button" disabled={pending} onClick={() => run(() => submitCourseAction(id))} className={cn(btn, 'text-grove-300')}>
            Submit for review
          </button>
        )}
        {status === 'in_review' && (
          <button type="button" disabled={pending} onClick={() => run(() => withdrawCourseAction(id))} className={btn}>
            Withdraw from review
          </button>
        )}
        {status === 'published' && (
          <button type="button" disabled={pending} onClick={() => run(() => archiveCourseAction(id, true))} className={btn}>
            Unpublish
          </button>
        )}
        {status === 'archived' && (
          <button type="button" disabled={pending} onClick={() => run(() => archiveCourseAction(id, false))} className={btn}>
            Restore to draft
          </button>
        )}
        {!hasStudents && status !== 'in_review' && !confirmDelete && (
          <button type="button" disabled={pending} onClick={() => setConfirmDelete(true)} className={cn(btn, 'text-danger-400 hover:text-danger-400')}>
            Delete
          </button>
        )}
        {confirmDelete && (
          <span className="flex items-center gap-1 pl-3 text-sm">
            <span className="text-mute">Delete permanently?</span>
            <button type="button" disabled={pending} onClick={() => run(() => deleteCourseAction(id))} className={cn(btn, 'font-medium text-danger-400')}>
              Yes, delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className={btn}>
              Cancel
            </button>
          </span>
        )}
        {pending && <Loader2 aria-label="Working" className="ml-2 size-4 animate-spin" />}
      </div>
      <div aria-live="polite">{result && (result.ok ? result.message && <Notice tone="success">{result.message}</Notice> : <Notice tone="error">{result.error}</Notice>)}</div>
    </div>
  )
}
