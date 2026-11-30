'use client'

import { useRef, useState } from 'react'
import { Loader2, Upload, X } from 'lucide-react'
import { cn } from '@/lib/cn'

export type UploadKind = 'avatar' | 'image' | 'video' | 'document' | 'caption'

const ACCEPT: Record<UploadKind, string> = {
  avatar: 'image/jpeg,image/png,image/webp,image/avif',
  image: 'image/jpeg,image/png,image/webp,image/avif',
  video: 'video/mp4,video/webm,video/quicktime,video/x-m4v',
  document: '.pdf,.zip,.ppt,.pptx,.doc,.docx,.txt,.md,.key',
  caption: '.vtt,.srt',
}

type Signed = { uploadUrl: string; apiKey: string; signature: string; timestamp: number; folder: string; allowed_formats: string; maxBytes: number }

/** Uploads a file straight from the browser to Cloudinary using a short-lived server signature. */
export async function uploadFile(file: File, kind: UploadKind, onProgress?: (pct: number) => void): Promise<string> {
  const signRes = await fetch('/api/uploads/sign', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind }) })
  const signed = (await signRes.json()) as Signed & { error?: string }
  if (!signRes.ok) throw new Error(signed.error ?? 'Could not start the upload.')
  if (file.size > signed.maxBytes) throw new Error(`That file is too large (max ${Math.round(signed.maxBytes / 1024 / 1024)} MB).`)
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', signed.apiKey)
  form.append('timestamp', String(signed.timestamp))
  form.append('signature', signed.signature)
  form.append('folder', signed.folder)
  form.append('allowed_formats', signed.allowed_formats)
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', signed.uploadUrl)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as { secure_url?: string; error?: { message?: string } }
        if (xhr.status >= 200 && xhr.status < 300 && body.secure_url) resolve(body.secure_url)
        else reject(new Error(body.error?.message ?? 'Upload failed.'))
      } catch {
        reject(new Error('Upload failed.'))
      }
    }
    xhr.onerror = () => reject(new Error('Network error during upload. Check your connection and try again.'))
    xhr.send(form)
  })
}

export function Uploader({ kind, value, onChange, label, className, preview = true }: { kind: UploadKind; value?: string | null; onChange: (url: string | null) => void; label: string; className?: string; preview?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handle(file: File | undefined) {
    if (!file) return
    setError(null)
    setProgress(0)
    try {
      onChange(await uploadFile(file, kind, setProgress))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.')
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      {value && preview && (kind === 'image' || kind === 'avatar') && (
        // eslint-disable-next-line @next/next/no-img-element -- preview of a just-uploaded file
        <img src={value} alt="" className="aspect-video w-full max-w-sm border hairline object-cover" />
      )}
      {value && preview && kind === 'video' && <video src={value} controls preload="metadata" className="aspect-video w-full max-w-md bg-black" />}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={progress !== null} className="inline-flex h-10 items-center gap-2 border border-current/25 px-4 text-sm hover:border-current/60 disabled:opacity-60">
          {progress !== null ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Upload aria-hidden className="size-4" />}
          {progress !== null ? `Uploading… ${progress}%` : value ? `Replace ${label.toLowerCase()}` : label}
        </button>
        {value && progress === null && (
          <button type="button" onClick={() => onChange(null)} className="inline-flex h-10 items-center gap-1.5 px-3 text-sm text-mute hover:text-paper">
            <X aria-hidden className="size-4" /> Remove
          </button>
        )}
        {value && !preview && <span className="max-w-[16rem] truncate text-xs text-mute">{decodeURIComponent(value.split('/').pop() ?? '')}</span>}
      </div>
      <input ref={input} type="file" accept={ACCEPT[kind]} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => handle(e.target.files?.[0])} />
      {error && <p role="alert" className="text-xs text-danger-400">{error}</p>}
    </div>
  )
}
