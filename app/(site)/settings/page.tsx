import type { Metadata } from 'next'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { oauthAccounts, sessions, users } from '@/lib/db/schema'
import { requireUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { isEmailConfigured } from '@/lib/email'
import { isUploadConfigured } from '@/lib/services/uploads'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Notice } from '@/components/ui/notice'
import { ProfileForm, PreferencesForm, PasswordForm, TwoFactorPanel, SessionsPanel } from '@/components/settings/forms'

export const metadata: Metadata = { title: 'Settings', robots: { index: false } }

const TABS = ['profile', 'security', 'preferences', 'data'] as const

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; connected?: string }> }) {
  const sessionUser = await requireUser('/settings')
  const params = await searchParams
  const tab = TABS.find((t) => t === params.tab) ?? 'profile'
  const [user] = await db.select().from(users).where(eq(users.id, sessionUser.id))
  const linked = await db.select({ provider: oauthAccounts.provider }).from(oauthAccounts).where(eq(oauthAccounts.userId, user.id))
  const deviceCount = (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, user.id))).length

  return (
    <div className="container-page max-w-4xl pb-20">
      <PageHeader title="Settings" description={user.email} />
      <div className="mt-8">
        <SubNav label="Settings sections" current={`/settings?tab=${tab}`} items={TABS.map((t) => ({ href: `/settings?tab=${t}`, label: t[0].toUpperCase() + t.slice(1) }))} />
      </div>
      <div className="mt-10">
        {tab === 'profile' && (
          <ProfileForm
            uploadsEnabled={isUploadConfigured()}
            isTutor={user.role !== 'student'}
            user={{ fullName: user.fullName, headline: user.headline ?? '', bio: user.bio ?? '', website: user.website ?? '', socialYoutube: user.socialYoutube ?? '', socialLinkedin: user.socialLinkedin ?? '', socialTwitter: user.socialTwitter ?? '', socialInstagram: user.socialInstagram ?? '', nationality: user.nationality ?? '', phone: user.phone ?? '', avatarUrl: user.avatarUrl ?? '' }}
          />
        )}
        {tab === 'security' && (
          <div className="space-y-14">
            {params.connected && <Notice tone="success">Account connected.</Notice>}
            <PasswordForm hasPassword={Boolean(user.passwordHash)} />
            <TwoFactorPanel enabled={user.twoFactorEnabled} emailReady={isEmailConfigured() || !env.isProduction} />
            <section aria-labelledby="connected-heading" className="border-t hairline pt-10">
              <h2 id="connected-heading" className="display text-2xl">Connected accounts</h2>
              <ul className="mt-6 divide-y divide-current/10 border-y hairline">
                {(['google', 'github'] as const).map((p) => {
                  const isLinked = linked.some((l) => l.provider === p)
                  const configured = Boolean(env.oauth(p))
                  return (
                    <li key={p} className="flex items-center justify-between gap-4 py-4">
                      <span className="capitalize">{p === 'github' ? 'GitHub' : 'Google'}</span>
                      {isLinked ? <span className="text-sm text-grove-300">Connected</span> : configured ? <a href={`/api/auth/oauth/${p}?link=1`} className="text-sm underline underline-offset-4">Connect</a> : <span className="text-sm text-mute">Not available</span>}
                    </li>
                  )
                })}
              </ul>
            </section>
            <SessionsPanel deviceCount={deviceCount} />
          </div>
        )}
        {tab === 'preferences' && <PreferencesForm prefs={{ autoplay: user.preferences.autoplay ?? true, playbackSpeed: user.preferences.playbackSpeed ?? 1, emailCourseUpdates: user.preferences.emailCourseUpdates ?? true, emailProductNews: user.preferences.emailProductNews ?? false }} />}
        {tab === 'data' && (
          <section className="max-w-xl space-y-6">
            <h2 className="display text-2xl">Your data</h2>
            <p className="leading-relaxed text-mute">Download a copy of everything Grove stores about you: profile, enrolments, progress, reviews, purchases and, if you teach, sales and payouts.</p>
            <a href="/api/account/export" className="inline-flex h-11 items-center bg-paper px-5 text-sm font-medium text-ink hover:bg-paper-2">Download my data (JSON)</a>
            <p className="text-sm text-mute">To close your account, contact us from the email address on your account and we’ll handle it within 30 days.</p>
          </section>
        )}
      </div>
    </div>
  )
}
