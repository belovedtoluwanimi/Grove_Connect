'use client'

import { Plus, Trash2 } from 'lucide-react'
import { inputClass } from '@/components/ui/field'
import { newId, type QuizQuestion } from './types'

export function QuizBuilder({ questions, onChange, lectureId }: { questions: QuizQuestion[]; onChange: (q: QuizQuestion[]) => void; lectureId: string }) {
  const update = (i: number, patch: Partial<QuizQuestion>) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  return (
    <div className="space-y-6">
      {questions.length === 0 && <p className="text-sm text-mute">No questions yet.</p>}
      {questions.map((q, i) => (
        <fieldset key={q.id} className="border hairline p-4">
          <legend className="eyebrow px-1 text-[0.65rem] text-mute">Question {i + 1}</legend>
          <label htmlFor={`${lectureId}-q-${q.id}`} className="sr-only">Question {i + 1} text</label>
          <textarea id={`${lectureId}-q-${q.id}`} value={q.question} maxLength={1000} onChange={(e) => update(i, { question: e.target.value })} className={`${inputClass} h-auto min-h-16 py-2`} />
          <p id={`${lectureId}-q-${q.id}-hint`} className="mt-3 text-xs text-mute">Select the correct answer.</p>
          <ul className="mt-2 space-y-2" aria-describedby={`${lectureId}-q-${q.id}-hint`}>
            {q.options.map((opt, oi) => (
              <li key={oi} className="flex items-center gap-2">
                <input type="radio" name={`${lectureId}-${q.id}-correct`} checked={q.correctIndex === oi} onChange={() => update(i, { correctIndex: oi })} aria-label={`Mark option ${oi + 1} correct`} className="size-5 shrink-0 accent-grove-500" />
                <input value={opt} maxLength={500} aria-label={`Option ${oi + 1}`} onChange={(e) => update(i, { options: q.options.map((o, k) => (k === oi ? e.target.value : o)) })} className={inputClass} />
                <button
                  type="button"
                  aria-label={`Remove option ${oi + 1}`}
                  disabled={q.options.length <= 2}
                  onClick={() => {
                    const options = q.options.filter((_, k) => k !== oi)
                    update(i, { options, correctIndex: Math.min(q.correctIndex > oi ? q.correctIndex - 1 : q.correctIndex === oi ? 0 : q.correctIndex, options.length - 1) })
                  }}
                  className="inline-flex size-11 shrink-0 items-center justify-center text-mute hover:text-paper disabled:opacity-30"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-4">
            {q.options.length < 6 && (
              <button type="button" onClick={() => update(i, { options: [...q.options, `Option ${String.fromCharCode(65 + q.options.length)}`] })} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-grove-300">
                <Plus aria-hidden className="size-4" /> Add option
              </button>
            )}
            <button type="button" onClick={() => onChange(questions.filter((_, j) => j !== i))} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-danger-400">
              <Trash2 aria-hidden className="size-4" /> Delete question
            </button>
          </div>
        </fieldset>
      ))}
      {questions.length < 100 && (
        <button type="button" onClick={() => onChange([...questions, { id: newId('q'), question: 'New question', options: ['Option A', 'Option B'], correctIndex: 0 }])} className="inline-flex min-h-10 items-center gap-1.5 border border-current/25 px-4 text-sm hover:border-current/60">
          <Plus aria-hidden className="size-4" /> Add question
        </button>
      )}
    </div>
  )
}
