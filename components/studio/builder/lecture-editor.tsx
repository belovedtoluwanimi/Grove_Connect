'use client'

import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react'
import { inputClass } from '@/components/ui/field'
import { Uploader } from '@/components/app/uploader'
import { isAllowedMediaUrl } from '@/lib/media'
import { QuizBuilder } from './quiz-builder'
import { ResourcesEditor } from './resources-editor'
import { RichText } from './rich-text'
import type { Lecture } from './types'
import { cn } from '@/lib/cn'

const TYPE_LABEL: Record<Lecture['type'], string> = {
  video: 'Video',
  video_slide: 'Video + slides',
  article: 'Article',
  quiz: 'Quiz',
  practice_test: 'Practice test',
  assignment: 'Assignment',
}

type Props = {
  lecture: Lecture
  number: string
  open: boolean
  onToggle: () => void
  onChange: (l: Lecture) => void
  onDelete: () => void
  onMove: (dir: -1 | 1) => void
  canMoveUp: boolean
  canMoveDown: boolean
  uploadsEnabled: boolean
  readOnly: boolean
}

export function LectureEditor({ lecture, number, open, onToggle, onChange, onDelete, onMove, canMoveUp, canMoveDown, uploadsEnabled, readOnly }: Props) {
  const set = (patch: Partial<Lecture>) => onChange({ ...lecture, ...patch })
  const id = `lec-${lecture.id}`
  const isVideo = lecture.type === 'video' || lecture.type === 'video_slide'
  const missing =
    (isVideo && !lecture.videoUrl) || ((lecture.type === 'article' || lecture.type === 'assignment') && !lecture.content?.replace(/<[^>]*>/g, '').trim()) || ((lecture.type === 'quiz' || lecture.type === 'practice_test') && !lecture.quizData?.length)

  return (
    <li className="border hairline bg-ink">
      <div className="flex items-center gap-1 pr-1">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-3 text-left">
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-mute transition-transform', open && 'rotate-180')} />
          <span className="eyebrow shrink-0 text-[0.65rem] text-mute tabular">{number}</span>
          <span className="min-w-0 truncate text-sm">{lecture.title || 'Untitled lecture'}</span>
          <span className="eyebrow ml-auto hidden shrink-0 text-[0.62rem] text-mute sm:inline">{TYPE_LABEL[lecture.type]}</span>
          {lecture.isFreePreview && <span className="eyebrow hidden shrink-0 text-[0.62rem] text-grove-300 sm:inline">Preview</span>}
          {missing && <span className="size-2 shrink-0 rounded-full bg-sun-500" title="Needs content" aria-label="Needs content" />}
        </button>
        {!readOnly && (
          <>
            <button type="button" onClick={() => onMove(-1)} disabled={!canMoveUp} aria-label={`Move lecture ${lecture.title} up`} className="inline-flex size-10 items-center justify-center text-mute hover:text-paper disabled:opacity-25">
              <ArrowUp aria-hidden className="size-4" />
            </button>
            <button type="button" onClick={() => onMove(1)} disabled={!canMoveDown} aria-label={`Move lecture ${lecture.title} down`} className="inline-flex size-10 items-center justify-center text-mute hover:text-paper disabled:opacity-25">
              <ArrowDown aria-hidden className="size-4" />
            </button>
          </>
        )}
      </div>

      {open && (
        <fieldset id={id} disabled={readOnly} className="space-y-6 border-t hairline p-4 sm:p-5">
          <legend className="sr-only">Lecture {number}</legend>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-title`} className="text-sm font-medium">Lecture title</label>
              <input id={`${id}-title`} value={lecture.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-type`} className="text-sm font-medium">Type</label>
              <select id={`${id}-type`} value={lecture.type} onChange={(e) => set({ type: e.target.value as Lecture['type'] })} className={cn(inputClass, '[&>option]:bg-coal')}>
                {Object.entries(TYPE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input type="checkbox" checked={lecture.isFreePreview ?? false} onChange={(e) => set({ isFreePreview: e.target.checked })} className="size-5 accent-grove-500" />
            Free preview — anyone can watch this on the course page
          </label>

          {isVideo && (
            <div className="space-y-4">
              <p className="text-sm font-medium">Video</p>
              {uploadsEnabled ? <Uploader kind="video" label="Upload video" value={lecture.videoUrl} onChange={(url) => set({ videoUrl: url ?? undefined })} /> : <p className="text-sm text-mute">Uploads aren’t configured yet.</p>}
              {lecture.videoUrl && uploadsEnabled && (
                <div>
                  <p className="mb-2 text-sm font-medium">Captions <span className="font-normal text-mute">(.vtt or .srt, optional)</span></p>
                  <Uploader kind="caption" label="Upload captions" preview={false} value={lecture.captionUrl} onChange={(url) => set({ captionUrl: url ?? undefined })} />
                </div>
              )}
            </div>
          )}

          {lecture.type === 'video_slide' && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Slides</p>
              <SlideUrlInput id={`${id}-slides`} value={lecture.slideUrl ?? ''} onChange={(slideUrl) => set({ slideUrl: slideUrl || undefined })} />
              {uploadsEnabled && <Uploader kind="document" label="Upload slides (PDF)" preview={false} value={lecture.slideUrl} onChange={(url) => set({ slideUrl: url ?? undefined })} />}
            </div>
          )}

          {lecture.type === 'article' && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Article</p>
              <RichText label={`Article for ${lecture.title}`} value={lecture.content ?? ''} onChange={(content) => set({ content })} readOnly={readOnly} />
            </div>
          )}

          {lecture.type === 'assignment' && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Assignment instructions</p>
              <p className="text-xs text-mute">Explain what learners should make and how to submit it. They’ll write a short description and can add a link (Drive, GitHub, Behance…). You review submissions and give feedback in Studio → Assignments.</p>
              <RichText label={`Instructions for ${lecture.title}`} value={lecture.content ?? ''} onChange={(content) => set({ content })} readOnly={readOnly} />
            </div>
          )}

          {(lecture.type === 'quiz' || lecture.type === 'practice_test') && <QuizBuilder lectureId={lecture.id} questions={lecture.quizData ?? []} onChange={(quizData) => set({ quizData })} />}

          <div className="space-y-2">
            <p className="text-sm font-medium">Resources</p>
            <ResourcesEditor lectureId={lecture.id} resources={lecture.resources ?? []} onChange={(resources) => set({ resources })} uploadsEnabled={uploadsEnabled} />
          </div>

          <div className="border-t hairline pt-4">
            <button type="button" onClick={onDelete} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-danger-400">
              <Trash2 aria-hidden className="size-4" /> Delete lecture
            </button>
          </div>
        </fieldset>
      )}
    </li>
  )
}

function SlideUrlInput({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const invalid = Boolean(value) && !isAllowedMediaUrl(value)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-mute">Google Slides embed link (File → Share → Publish to web → Embed), or upload a PDF below</label>
      <input id={id} value={value} placeholder="https://docs.google.com/presentation/d/…/embed" aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value.trim())} className={inputClass} />
      {invalid && <p role="alert" className="text-xs text-danger-400">Use a docs.google.com link or upload the file.</p>}
    </div>
  )
}
