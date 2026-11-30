'use client'

import dynamic from 'next/dynamic'
import 'react-quill-new/dist/quill.snow.css'
import { Skeleton } from '@/components/ui/misc'

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> })

const MODULES = {
  toolbar: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['blockquote', 'code-block', 'link'], ['clean']],
}

/** Article editor. Output is sanitised again on the server before it is stored. */
export function RichText({ value, onChange, label, readOnly }: { value: string; onChange: (html: string) => void; label: string; readOnly?: boolean }) {
  return (
    <div className="surface-paper [&_.ql-container]:min-h-56 [&_.ql-container]:text-base [&_.ql-editor]:min-h-56" aria-label={label} role="group">
      <ReactQuill theme="snow" value={value} onChange={onChange} modules={MODULES} readOnly={readOnly} />
    </div>
  )
}
