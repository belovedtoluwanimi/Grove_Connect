'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import type { Lecture, QuizQuestion } from '@/lib/validation/curriculum'
import { cn } from '@/lib/cn'
import { AssignmentLecture } from './discussions'

type Props = { lecture: Lecture; localVideoUrl: string | null; autoplay: boolean; speed: number; onFinished: () => void; courseId: string; viewerMode: 'learner' | 'staff' }

export function LectureContent({ lecture, localVideoUrl, autoplay, speed, onFinished, courseId, viewerMode }: Props) {
  if (lecture.type === 'assignment') return <AssignmentLecture courseId={courseId} lecture={lecture} mode={viewerMode} onFinished={onFinished} />
  if (lecture.type === 'video' || lecture.type === 'video_slide') {
    return (
      <div className={cn('bg-black', lecture.type === 'video_slide' && 'lg:grid lg:grid-cols-[3fr_2fr]')}>
        <VideoPlayer src={localVideoUrl ?? lecture.videoUrl} captionUrl={lecture.captionUrl} autoplay={autoplay} speed={speed} onEnded={onFinished} />
        {lecture.type === 'video_slide' &&
          (lecture.slideUrl ? (
            <iframe src={lecture.slideUrl} title={`Slides for ${lecture.title}`} className="aspect-video h-full w-full border-t border-white/10 bg-paper lg:border-l lg:border-t-0" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" />
          ) : (
            <p className="flex items-center justify-center p-6 text-sm text-mute">No slides attached to this lesson.</p>
          ))}
      </div>
    )
  }
  if (lecture.type === 'article') {
    return (
      <article className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        {/* Article HTML is sanitised on the server when the tutor saves it. */}
        <div className="prose-grove text-[1.05rem]" dangerouslySetInnerHTML={{ __html: lecture.content || '<p>This lesson has no text yet.</p>' }} />
        <button type="button" onClick={onFinished} className="mt-8 inline-flex h-11 items-center bg-grove-500 px-5 font-medium text-ink hover:bg-grove-400">
          Complete and continue
        </button>
      </article>
    )
  }
  return <Quiz questions={lecture.quizData ?? []} practice={lecture.type === 'practice_test'} onFinished={onFinished} />
}

function VideoPlayer({ src, captionUrl, autoplay, speed, onEnded }: { src?: string | null; captionUrl?: string; autoplay: boolean; speed: number; onEnded: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed
  }, [speed, src])
  if (!src) return <p className="flex aspect-video items-center justify-center text-sm text-mute">This lesson’s video hasn’t been uploaded yet.</p>
  const vtt = captionUrl && /\.vtt($|\?)/i.test(captionUrl) ? captionUrl : undefined
  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      autoPlay={autoplay}
      preload="metadata"
      controlsList="nodownload"
      crossOrigin={vtt ? 'anonymous' : undefined}
      onEnded={onEnded}
      onLoadedMetadata={(e) => (e.currentTarget.playbackRate = speed)}
      className="aspect-video max-h-[75dvh] w-full bg-black"
    >
      {vtt && <track kind="captions" src={vtt} srcLang="en" label="English" default />}
    </video>
  )
}

function Quiz({ questions, practice, onFinished }: { questions: QuizQuestion[]; practice: boolean; onFinished: () => void }) {
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)

  if (questions.length === 0) return <p className="px-6 py-16 text-center text-mute">This quiz has no questions yet.</p>

  if (index >= questions.length) {
    const passed = score / questions.length >= 0.7
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center sm:px-6">
        <p className="eyebrow text-mute">{practice ? 'Practice test' : 'Quiz'} complete</p>
        <p className="display mt-4 text-5xl tabular">{score} / {questions.length}</p>
        <p className="mt-3 text-mute">{passed ? 'Great work — you’ve got this.' : 'Worth another look. Review the lesson and try again.'}</p>
        <div className="mt-8 flex justify-center gap-3">
          <button type="button" onClick={() => { setIndex(0); setScore(0); setSelected(null); setChecked(false) }} className="h-11 border border-current/25 px-5 text-sm">Retake</button>
          <button type="button" onClick={onFinished} className="h-11 bg-grove-500 px-5 text-sm font-medium text-ink">Continue</button>
        </div>
      </section>
    )
  }

  const q = questions[index]
  return (
    <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6" aria-labelledby="quiz-question">
      <p className="eyebrow text-mute tabular">Question {index + 1} of {questions.length}</p>
      <h2 id="quiz-question" className="display mt-4 text-2xl">{q.question}</h2>
      <fieldset className="mt-6 space-y-2" disabled={checked}>
        <legend className="sr-only">Choose an answer</legend>
        {q.options.map((option, i) => {
          const isCorrect = checked && i === q.correctIndex
          const isWrong = checked && i === selected && i !== q.correctIndex
          return (
            <label key={i} className={cn('flex cursor-pointer items-center gap-3 border px-4 py-3', isCorrect ? 'border-grove-500 bg-grove-900/30' : isWrong ? 'border-danger-500 bg-danger-500/10' : selected === i ? 'border-paper' : 'hairline hover:border-current/40')}>
              <input type="radio" name={`q-${q.id}`} checked={selected === i} onChange={() => setSelected(i)} className="accent-[#1fa971]" />
              <span className="flex-1">{option}</span>
              {isCorrect && <CheckCircle2 aria-label="Correct answer" className="size-4 text-grove-400" />}
              {isWrong && <XCircle aria-label="Your answer — incorrect" className="size-4 text-danger-400" />}
            </label>
          )
        })}
      </fieldset>
      <p className="sr-only" aria-live="polite">{checked ? (selected === q.correctIndex ? 'Correct.' : 'Not quite.') : ''}</p>
      <div className="mt-6">
        {!checked ? (
          <button type="button" disabled={selected === null} onClick={() => { setChecked(true); if (selected === q.correctIndex) setScore((s) => s + 1) }} className="h-11 bg-paper px-5 text-sm font-medium text-ink disabled:opacity-50">Check answer</button>
        ) : (
          <button type="button" onClick={() => { setIndex((i) => i + 1); setSelected(null); setChecked(false) }} className="h-11 bg-paper px-5 text-sm font-medium text-ink">{index + 1 === questions.length ? 'See results' : 'Next question'}</button>
        )}
      </div>
    </section>
  )
}
