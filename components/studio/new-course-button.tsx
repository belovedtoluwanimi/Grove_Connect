import { Plus } from 'lucide-react'
import { createCourseAction } from '@/app/actions/studio'
import { SubmitButton } from '@/components/ui/form-bits'

export function NewCourseButton({ variant = 'primary' }: { variant?: 'primary' | 'outline' }) {
  return (
    <form action={createCourseAction}>
      <SubmitButton variant={variant} pendingText="Creating…">
        <Plus aria-hidden className="size-4" /> New course
      </SubmitButton>
    </form>
  )
}
