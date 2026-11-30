import type { Metadata } from 'next'
import { getCurrentUser } from '@/lib/auth/session'
import { becomeTutorAction } from '@/app/actions/auth'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { splitAmount } from '@/lib/services/fees'
import { SUBMISSION_RULES } from '@/lib/validation/course-rules'
import { ButtonLink } from '@/components/ui/button'
import { SubmitButton } from '@/components/ui/form-bits'
import { SectionHeader } from '@/components/ui/misc'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'

export const metadata: Metadata = {
  title: 'Teach on Grove',
  description: 'Turn what you know into a course. Build it in the Grove tutor studio, get it reviewed, and earn on every sale — paid in naira.',
  alternates: { canonical: '/teach' },
}

const STEPS = [
  ['Plan', 'Decide who the course is for and what they’ll be able to do at the end. The studio walks you through objectives and requirements.'],
  ['Build', `Upload video lessons, write readings, add quizzes and downloadable resources. Aim for at least ${SUBMISSION_RULES.minLectures} lessons in ${SUBMISSION_RULES.minSections}+ sections.`],
  ['Submit for review', 'A Grove reviewer checks quality and originality. If something needs work, you’ll get specific feedback — not a silent rejection.'],
  ['Publish & earn', 'Once approved your course goes live in the Academy. Every sale lands in your studio balance; request a payout to your bank any time.'],
]

export default async function TeachPage() {
  const user = await getCurrentUser()
  const share = 100 - env.platformFeeBps / 100
  const example = splitAmount(2_000_000, env.platformFeeBps)
  const isTutor = user && user.role !== 'student'

  const cta = isTutor ? (
    <ButtonLink href="/studio" size="lg">Open your studio</ButtonLink>
  ) : user ? (
    <form action={becomeTutorAction}><SubmitButton size="lg" pendingText="Setting up…">Start teaching</SubmitButton></form>
  ) : (
    <ButtonLink href="/signup?intent=teach" size="lg">Create a tutor account</ButtonLink>
  )

  return (
    <>
      <section className="relative isolate container-page pb-16 pt-14 md:pb-24 md:pt-24">
        <PageGlow palette="grove" />
        <p className="eyebrow text-grove-300">Teach on Grove</p>
        <h1 className="display mt-8 max-w-[15ch] text-display-xl"><KineticText text={`Teach what you know. *Keep ${share}%.*`} delay={0.1} /></h1>
        <div className="mt-10 grid gap-10 md:grid-cols-12 md:items-end">
          <p className="max-w-xl text-lg leading-relaxed text-paper/80 md:col-span-7">Editors, designers, developers, musicians, marketers — if people ask you how you do it, there’s a course in you. Grove gives you the tools, the review and the audience.</p>
          <div className="md:col-span-5 md:text-right">{cta}</div>
        </div>
      </section>

      <section className="surface-paper">
        <div className="container-page py-20 md:py-28">
          <SectionHeader index="01" eyebrow="How it works" title="From idea to income in four steps." />
          <ol className="mt-14 grid gap-px bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="bg-paper p-6 md:p-8">
                <span className="eyebrow text-grove-700 tabular">0{i + 1}</span>
                <h3 className="display mt-6 text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-mute-ink">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page py-20 md:py-28">
        <SectionHeader index="02" eyebrow="Earnings" title="Simple, transparent pricing." intro={`Students pay the price you set. Grove keeps ${env.platformFeeBps / 100}% to run the platform, payments and reviews. You keep the rest.`}>
          <dl className="mt-12 grid max-w-2xl gap-px bg-current/10 sm:grid-cols-3">
            <div className="bg-ink p-6"><dt className="eyebrow text-mute">Course price</dt><dd className="display mt-3 text-3xl tabular">{formatMoney(example.gross)}</dd></div>
            <div className="bg-ink p-6"><dt className="eyebrow text-mute">Grove fee</dt><dd className="display mt-3 text-3xl tabular">{formatMoney(example.platformFee)}</dd></div>
            <div className="bg-ink p-6"><dt className="eyebrow text-grove-300">You earn</dt><dd className="display mt-3 text-3xl text-grove-300 tabular">{formatMoney(example.instructorAmount)}</dd></div>
          </dl>
          <ul className="mt-10 max-w-2xl space-y-3 text-paper/85">
            <li>— Payouts in naira to any Nigerian bank (PayPal and crypto also supported).</li>
            <li>— Minimum payout {formatMoney(env.payoutMinimumAmount)}. We verify your identity once before your first payout.</li>
            <li>— Free courses are welcome too — a great way to build an audience.</li>
          </ul>
        </SectionHeader>
      </section>

      <section className="border-t hairline bg-coal">
        <div className="container-page grid gap-8 py-20 md:grid-cols-12 md:items-center">
          <h2 className="display text-display-md md:col-span-8">Ready when you are.</h2>
          <div className="md:col-span-4 md:text-right">{cta}</div>
        </div>
      </section>
    </>
  )
}
