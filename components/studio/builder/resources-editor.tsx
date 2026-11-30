'use client'

import { useState } from 'react'
import { FileText, Link2, Trash2 } from 'lucide-react'
import { inputClass } from '@/components/ui/field'
import { Uploader } from '@/components/app/uploader'
import { isSafeExternalUrl } from '@/lib/media'
import { newId, type Resource } from './types'

export function ResourcesEditor({ resources, onChange, uploadsEnabled, lectureId }: { resources: Resource[]; onChange: (r: Resource[]) => void; uploadsEnabled: boolean; lectureId: string }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const full = resources.length >= 20

  function addLink() {
    if (!isSafeExternalUrl(url.trim())) return setError('Enter a full link starting with https://')
    onChange([...resources, { id: newId('r'), type: 'link', title: title.trim() || url.trim(), url: url.trim() }])
    setTitle('')
    setUrl('')
    setError(null)
  }

  return (
    <div className="space-y-4">
      {resources.length > 0 && (
        <ul className="border-t hairline">
          {resources.map((r) => (
            <li key={r.id} className="flex items-center gap-3 border-b hairline py-2 text-sm">
              {r.type === 'link' ? <Link2 aria-hidden className="size-4 text-mute" /> : <FileText aria-hidden className="size-4 text-mute" />}
              <input value={r.title} aria-label="Resource title" maxLength={200} onChange={(e) => onChange(resources.map((x) => (x.id === r.id ? { ...x, title: e.target.value } : x)))} className="min-w-0 flex-1 bg-transparent py-2 focus:outline-none" />
              <button type="button" aria-label={`Remove ${r.title || 'resource'}`} onClick={() => onChange(resources.filter((x) => x.id !== r.id))} className="inline-flex size-10 items-center justify-center text-mute hover:text-paper">
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs text-mute">Add a link</p>
            <input aria-label="Link title" placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
            <div className="flex gap-2">
              <input id={`${lectureId}-res-url`} aria-label="Link URL" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} className={inputClass} />
              <button type="button" onClick={addLink} className="h-11 shrink-0 border border-current/25 px-4 text-sm hover:border-current/60">Add</button>
            </div>
            {error && <p role="alert" className="text-xs text-danger-400">{error}</p>}
          </div>
          {uploadsEnabled && (
            <div className="space-y-2">
              <p className="text-xs text-mute">Or upload a file (PDF, slides, zip…)</p>
              <Uploader kind="document" label="Upload file" preview={false} onChange={(fileUrl) => fileUrl && onChange([...resources, { id: newId('r'), type: 'file', title: decodeURIComponent(fileUrl.split('/').pop() ?? 'File'), url: fileUrl }])} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
