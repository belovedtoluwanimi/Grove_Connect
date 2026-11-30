'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { inputClass } from '@/components/ui/field'
import { LectureEditor } from './lecture-editor'
import { newId, type Curriculum, type Lecture } from './types'

export function CurriculumEditor({ curriculum, onChange, uploadsEnabled, readOnly }: { curriculum: Curriculum; onChange: (c: Curriculum) => void; uploadsEnabled: boolean; readOnly: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirmSection, setConfirmSection] = useState<string | null>(null)

  const updateSection = (si: number, patch: Partial<Curriculum[number]>) => onChange(curriculum.map((s, i) => (i === si ? { ...s, ...patch } : s)))
  const updateLecture = (si: number, li: number, lecture: Lecture) => updateSection(si, { items: curriculum[si].items.map((l, i) => (i === li ? lecture : l)) })

  function moveSection(si: number, dir: -1 | 1) {
    const next = [...curriculum]
    const [s] = next.splice(si, 1)
    next.splice(si + dir, 0, s)
    onChange(next)
  }

  /** Moves within a section; at the edges it moves into the neighbouring section. */
  function moveLecture(si: number, li: number, dir: -1 | 1) {
    const next = curriculum.map((s) => ({ ...s, items: [...s.items] }))
    const [lecture] = next[si].items.splice(li, 1)
    const target = li + dir
    if (target >= 0 && target <= next[si].items.length) next[si].items.splice(target, 0, lecture)
    else if (dir === -1 && si > 0) next[si - 1].items.push(lecture)
    else if (dir === 1 && si < next.length - 1) next[si + 1].items.unshift(lecture)
    else next[si].items.splice(li, 0, lecture)
    onChange(next)
  }

  function addLecture(si: number) {
    const lecture: Lecture = { id: newId('l'), title: 'New lecture', type: 'video', videoUrl: undefined, slideUrl: undefined, captionUrl: undefined, resources: [], isFreePreview: false }
    updateSection(si, { items: [...curriculum[si].items, lecture] })
    setOpenId(lecture.id)
  }

  let counter = 0
  return (
    <div className="space-y-8">
      {curriculum.length === 0 && <p className="text-sm text-mute">Start by adding a section — for example “Getting started”.</p>}
      <ol className="space-y-8">
        {curriculum.map((section, si) => (
          <li key={section.id} className="border hairline bg-coal p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow text-[0.65rem] text-grove-300 tabular">Section {si + 1}</span>
              {!readOnly && (
                <div className="ml-auto flex items-center">
                  <button type="button" onClick={() => moveSection(si, -1)} disabled={si === 0} aria-label={`Move section ${section.title} up`} className="inline-flex size-10 items-center justify-center text-mute hover:text-paper disabled:opacity-25">
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button type="button" onClick={() => moveSection(si, 1)} disabled={si === curriculum.length - 1} aria-label={`Move section ${section.title} down`} className="inline-flex size-10 items-center justify-center text-mute hover:text-paper disabled:opacity-25">
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  {confirmSection === section.id ? (
                    <span className="flex items-center gap-1 text-sm">
                      <button type="button" onClick={() => onChange(curriculum.filter((_, i) => i !== si))} className="min-h-10 px-2 font-medium text-danger-400">Delete section</button>
                      <button type="button" onClick={() => setConfirmSection(null)} className="min-h-10 px-2 text-mute">Cancel</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => (section.items.length ? setConfirmSection(section.id) : onChange(curriculum.filter((_, i) => i !== si)))} aria-label={`Delete section ${section.title}`} className="inline-flex size-10 items-center justify-center text-mute hover:text-danger-400">
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
            <label htmlFor={`sec-${section.id}`} className="sr-only">Section {si + 1} title</label>
            <input id={`sec-${section.id}`} value={section.title} maxLength={200} disabled={readOnly} onChange={(e) => updateSection(si, { title: e.target.value })} className={`${inputClass} display mt-2 text-lg`} />

            <ul className="mt-4 space-y-2">
              {section.items.map((lecture, li) => {
                counter++
                const isFirst = si === 0 && li === 0
                const isLast = si === curriculum.length - 1 && li === section.items.length - 1
                return (
                  <LectureEditor
                    key={lecture.id}
                    lecture={lecture}
                    number={String(counter).padStart(2, '0')}
                    open={openId === lecture.id}
                    onToggle={() => setOpenId(openId === lecture.id ? null : lecture.id)}
                    onChange={(l) => updateLecture(si, li, l)}
                    onDelete={() => updateSection(si, { items: section.items.filter((_, i) => i !== li) })}
                    onMove={(dir) => moveLecture(si, li, dir)}
                    canMoveUp={!isFirst}
                    canMoveDown={!isLast}
                    uploadsEnabled={uploadsEnabled}
                    readOnly={readOnly}
                  />
                )
              })}
            </ul>
            {!readOnly && (
              <button type="button" onClick={() => addLecture(si)} className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-grove-300 hover:text-grove-400">
                <Plus aria-hidden className="size-4" /> Add lecture
              </button>
            )}
          </li>
        ))}
      </ol>
      {!readOnly && curriculum.length < 100 && (
        <button type="button" onClick={() => onChange([...curriculum, { id: newId('s'), title: `Section ${curriculum.length + 1}`, items: [] }])} className="inline-flex h-11 items-center gap-2 border border-current/25 px-5 text-sm hover:border-current/60">
          <Plus aria-hidden className="size-4" /> Add section
        </button>
      )}
    </div>
  )
}
