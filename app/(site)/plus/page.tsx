import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { MOSAIC, photo } from '@/lib/imagery'
import { Award, CheckCircle2, Infinity as InfinityIcon, Sparkles, Users, WifiOff } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { getActivePlan, getPersonalSubscription, PLUS_NAME } from '@/lib/services/subscriptions'
import { KineticText } from '@/components/motion/primitives'
import { PageGlow } from '@/components/motion/decor'
import { ButtonLink } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { CancelPlusButton, SubscribeButton } from '@/components/plus/plus-forms'

export const metadata: Metadata = {
  title: PLUS_NAME,
  description: 'One subscription, every course in the plan. Learn as much as you like for one monthly or annual price.',
  alternates: { canonical: '/plus' },
}

const FAQ = [
  ['Which courses are included?', 'Every course whose instructor has opted in to Grove Plus. Look for the “Included in Plus” label, or browse them all with the Plus filter on the courses page.'],
  ['What happens when my plan ends?', 'You lose access to Plus courses until you renew, but your progress, notes and any certificates you’ve earned are kept. Courses you bought separately are always yours.'],
  ['Does it renew automatically?', 'No. Each payment covers one month (or one year). We email you a few days before it ends so you can renew if you want to.'],
  ['How are instructors paid?', 'After Grove’s fee, subscription revenue is shared every month between instructors according to how many lessons learners complete in their courses.'],
  ['Can I buy Plus for my team?', 'Yes — create a team, choose the number of seats and invite people by email. You can see everyone’s progress from the team page.'],
] as const

export default async function PlusPage() {
  const user = await getCurrentUser()
  const [plan, personal] = user ? await Promise.all([getActivePlan(user.id), getPersonalSubscription(user.id)]) : [null, null]
  const prices = env.plusPrices
  const annualSaving = Math.max(0, Math.round((1 - prices.annual / (prices.monthly * 12)) * 100))
  const dateFmt = (d: Date) => d.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      <section className="relative isolate overflow-hidden border-b hairline">
        <PageGlow palette="grove" />
        {/* A wall of course worlds scrolling past — "every course in it" */}
        <div aria-hidden className="pointer-events-none absolute -right-24 top-0 -z-10 hidden h-full w-[48%] rotate-[8deg] grid-cols-2 gap-4 lg:grid">
          {[0, 1].map((col) => (
            <div key={col} className="relative h-[180%] -translate-y-1/4 overflow-hidden">
              <div className={col ? 'animate-[scroll-up_40s_linear_infinite_reverse]' : 'animate-[scroll-up_34s_linear_infinite]'}>
                {[...MOSAIC, ...MOSAIC].map((key, i) => (
                  <div key={i} className="relative mb-4 aspect-[4/5] overflow-hidden rounded-3xl ring-1 ring-white/10">
                    <Image src={photo(key, 500)} alt="" fill sizes="22vw" className="object-cover" />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-ink to-transparent" />
        </div>
        <div className="container-page pb-14 pt-14 md:pt-24">
          <p className="eyebrow inline-flex items-center gap-2 text-grove-300"><Sparkles aria-hidden className="size-4" /> {PLUS_NAME}</p>
          <h1 className="display mt-6 max-w-4xl text-display-lg"><KineticText text="One plan. *Every course in it.*" delay={0.1} /></h1>
          <p className="mt-6 max-w-xl text-lg text-paper/80">Learn as many Plus courses as you like for one price. Switch between skills, finish what you start, and earn certificates along the way.</p>

          {plan && (
            <Notice tone="success" className="mt-10 max-w-xl" title={plan.source === 'team' ? `You’re on ${plan.organizationName}’s team plan` : `Your ${PLUS_NAME} plan is active`}>
              Access runs until {dateFmt(plan.currentPeriodEnd)}.{' '}
              <Link href="/courses?plus=1" className="underline underline-offset-4">Browse Plus courses</Link>
            </Notice>
          )}
        </div>
      </section>

      <section aria-labelledby="pricing-h" className="container-page py-16 md:py-20">
        <h2 id="pricing-h" className="sr-only">Pricing</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="flex flex-col border hairline bg-coal p-7">
            <p className="eyebrow text-mute">Monthly</p>
            <p className="display mt-4 text-5xl tabular">{formatMoney(prices.monthly)}</p>
            <p className="mt-1 text-sm text-mute">per month</p>
            <p className="mt-5 flex-1 text-sm text-paper/80">Try it for a month. Renew whenever you like.</p>
            <SubscribeButton plan="monthly" label={plan?.source === 'personal' ? 'Add a month' : 'Get monthly'} signedIn={Boolean(user)} variant="outline" className="mt-6" />
          </div>
          <div className="relative flex flex-col border border-grove-400/60 bg-coal p-7 shadow-[0_20px_60px_-30px_rgba(60,196,137,0.6)]">
            <span className="eyebrow absolute -top-3 left-7 bg-grove-400 px-2 py-0.5 text-[0.65rem] text-ink">Best value{annualSaving > 0 ? ` · save ${annualSaving}%` : ''}</span>
            <p className="eyebrow text-grove-300">Annual</p>
            <p className="display mt-4 text-5xl tabular">{formatMoney(prices.annual)}</p>
            <p className="mt-1 text-sm text-mute">per year · {formatMoney(Math.round(prices.annual / 12))}/month</p>
            <p className="mt-5 flex-1 text-sm text-paper/80">A full year of learning for less than ten months’ price.</p>
            <SubscribeButton plan="annual" label={plan?.source === 'personal' ? 'Add a year' : 'Get annual'} signedIn={Boolean(user)} className="mt-6" />
          </div>
          <div className="flex flex-col border hairline bg-coal p-7">
            <p className="eyebrow text-mute">Teams</p>
            <p className="display mt-4 text-5xl tabular">{formatMoney(prices.teamSeat)}</p>
            <p className="mt-1 text-sm text-mute">per seat, per month · 2+ seats</p>
            <p className="mt-5 flex-1 text-sm text-paper/80">Give your staff or students Plus access and track their progress in one place.</p>
            <ButtonLink href={user ? '/teams' : '/login?next=/teams'} variant="outline" size="lg" className="mt-6 w-full">Set up a team</ButtonLink>
          </div>
        </div>

        {personal && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border hairline p-5 text-sm">
            <p>
              Personal plan ({personal.plan}) · {personal.currentPeriodEnd > new Date() ? 'active until' : 'ended'} {dateFmt(personal.currentPeriodEnd)}
              {personal.cancelledAt && ' · renewal reminders off'}
            </p>
            {!personal.cancelledAt && personal.currentPeriodEnd > new Date() && <CancelPlusButton />}
          </div>
        )}
      </section>

      <section aria-labelledby="included-h" className="border-y hairline bg-coal py-16 md:py-20">
        <div className="container-page">
          <h2 id="included-h" className="display text-display-md">What’s included</h2>
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [InfinityIcon, 'Unlimited Plus courses', 'Start as many as you like while your plan is active.'],
              [Award, 'Certificates', 'Finish a course and get a verifiable certificate — yours to keep.'],
              [WifiOff, 'Offline lessons', 'Save videos to your device and learn without data.'],
              [Users, 'Q&A with instructors', 'Ask questions inside every course and get answers from the people who teach it.'],
            ].map(([Icon, title, body]) => {
              const I = Icon as typeof Award
              return (
                <li key={title as string}>
                  <I aria-hidden className="size-6 text-grove-300" />
                  <p className="mt-4 font-semibold">{title as string}</p>
                  <p className="mt-2 text-sm leading-relaxed text-mute">{body as string}</p>
                </li>
              )
            })}
          </ul>
          <ButtonLink href="/courses?plus=1" variant="outline" className="mt-10">See every Plus course</ButtonLink>
        </div>
      </section>

      <section aria-labelledby="plus-faq" className="container-page grid gap-12 py-16 md:grid-cols-12 md:py-24">
        <h2 id="plus-faq" className="display text-display-md md:col-span-4">Questions</h2>
        <div className="divide-y divide-white/10 border-y hairline md:col-span-8">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-semibold">
                {q}
                <CheckCircle2 aria-hidden className="size-4 shrink-0 text-mute transition-transform group-open:rotate-12 group-open:text-grove-300" />
              </summary>
              <p className="mt-3 leading-relaxed text-paper/75">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}
