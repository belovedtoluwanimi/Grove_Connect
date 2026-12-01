import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { formatMoney } from '@/lib/money'
import { getMyOrganization, getTeamOverview, listMyTeamInvites, PLUS_NAME } from '@/lib/services/subscriptions'
import { PageHeader } from '@/components/app/page-header'
import { Badge, EmptyState, Stat } from '@/components/ui/misc'
import { AcceptInviteButton, CreateTeamForm, InviteForm, LeaveTeamButton, RemoveMemberButton, SeatsForm } from '@/components/plus/plus-forms'

export const metadata: Metadata = { title: 'Teams', robots: { index: false } }

export default async function TeamsPage() {
  const user = await requireUser('/teams')
  const [org, invites] = await Promise.all([getMyOrganization(user.id), listMyTeamInvites(user)])
  const overview = org ? await getTeamOverview(user.id, org.id) : null
  const memberships = invites.filter((i) => i.role === 'member')
  const seatPrice = env.plusPrices.teamSeat
  const dateFmt = (d: Date) => d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="container-page pb-24">
      <PageHeader
        eyebrow={`${PLUS_NAME} for teams`}
        title={overview ? overview.org.name : 'Teams'}
        description={`Give your people unlimited access to every ${PLUS_NAME} course for ${formatMoney(seatPrice)} per seat each month, and follow their progress here.`}
      />

      {memberships.length > 0 && (
        <section aria-labelledby="my-teams" className="mt-10">
          <h2 id="my-teams" className="display text-2xl">Your team invitations</h2>
          <ul className="mt-5 divide-y divide-current/10 border-y hairline">
            {memberships.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-sm text-mute">{m.joinedAt ? `Member since ${dateFmt(m.joinedAt)}` : 'Invited you to join'}</p>
                </div>
                {m.joinedAt ? <LeaveTeamButton memberId={m.id} /> : <AcceptInviteButton memberId={m.id} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!overview ? (
        <section aria-labelledby="create-team" className="mt-12">
          <h2 id="create-team" className="display text-2xl">Start a team</h2>
          <p className="mb-6 mt-3 max-w-xl text-mute">Create your team, choose how many seats you need and pay for the first month. Then invite people by email — they get access as soon as they accept.</p>
          <CreateTeamForm />
        </section>
      ) : (
        <>
          <section aria-label="Team summary" className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
            <Stat label="Status" value={overview.active ? 'Active' : overview.subscription ? 'Expired' : 'Not paid yet'} hint={overview.subscription ? `${overview.active ? 'Until' : 'Ended'} ${dateFmt(overview.subscription.currentPeriodEnd)}` : undefined} />
            <Stat label="Seats" value={`${overview.members.length} / ${overview.subscription?.seats ?? 0}`} hint="used / paid" />
            <Stat label="Courses completed" value={overview.members.reduce((n, m) => n + m.coursesCompleted, 0).toLocaleString()} />
            <Stat label="Lessons (30 days)" value={overview.members.reduce((n, m) => n + m.lessonsLast30, 0).toLocaleString()} />
          </section>

          <div className="mt-14 grid gap-14 lg:grid-cols-2">
            <section aria-labelledby="seats-h">
              <h2 id="seats-h" className="display text-2xl">{overview.active ? 'Renew or change seats' : 'Activate your team'}</h2>
              <p className="mb-6 mt-3 text-sm text-mute">Each payment adds one month. {overview.active ? 'Renewing early adds the month on to your current end date.' : ''}</p>
              <SeatsForm organizationId={overview.org.id} minSeats={overview.members.length} defaultSeats={Math.max(2, overview.subscription?.seats ?? overview.members.length + 4)} seatPriceLabel={formatMoney(seatPrice)} seatPrice={seatPrice} />
            </section>
            <section aria-labelledby="invite-h">
              <h2 id="invite-h" className="display text-2xl">Invite people</h2>
              <p className="mb-6 mt-3 text-sm text-mute">They’ll get an email and a notification. Invites use a seat until you remove them.</p>
              <InviteForm organizationId={overview.org.id} />
            </section>
          </div>

          <section aria-labelledby="members-h" className="mt-16">
            <h2 id="members-h" className="display text-2xl">Members</h2>
            {overview.members.length === 0 ? (
              <EmptyState className="mt-6" title="No one yet">Invite people to get started.</EmptyState>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead>
                    <tr className="eyebrow border-b hairline text-[0.68rem] text-mute">
                      <th scope="col" className="py-3 pr-4 font-normal">Person</th>
                      <th scope="col" className="px-4 py-3 font-normal">Status</th>
                      <th scope="col" className="px-4 py-3 text-right font-normal">Started</th>
                      <th scope="col" className="px-4 py-3 text-right font-normal">Completed</th>
                      <th scope="col" className="px-4 py-3 text-right font-normal">Lessons (30d)</th>
                      <th scope="col" className="py-3 pl-4 font-normal"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.members.map((m) => (
                      <tr key={m.id} className="border-b hairline">
                        <td className="py-3 pr-4">
                          <p className="font-medium">{m.name || m.email}</p>
                          {m.name && <p className="text-xs text-mute">{m.email}</p>}
                        </td>
                        <td className="px-4 py-3">{m.role === 'owner' ? <Badge tone="grove">Owner</Badge> : m.joinedAt ? <Badge tone="grove">Joined</Badge> : <Badge tone="sun">Invited</Badge>}</td>
                        <td className="px-4 py-3 text-right tabular">{m.userId ? m.coursesStarted : '—'}</td>
                        <td className="px-4 py-3 text-right tabular">{m.userId ? m.coursesCompleted : '—'}</td>
                        <td className="px-4 py-3 text-right tabular">{m.userId ? m.lessonsLast30 : '—'}</td>
                        <td className="py-3 pl-4 text-right">{m.role === 'member' && <RemoveMemberButton organizationId={overview.org.id} memberId={m.id} />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
