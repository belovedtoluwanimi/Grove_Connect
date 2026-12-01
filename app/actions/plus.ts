'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { assertUser } from '@/lib/auth/session'
import { rateLimit } from '@/lib/rate-limit'
import { runAction, ServiceError, type ActionResult } from '@/lib/services/errors'
import { startSubscriptionCheckout } from '@/lib/services/orders'
import { REFERRAL_COOKIE } from '@/lib/services/affiliates'
import {
  acceptInvite,
  cancelPersonalSubscription,
  createOrganization,
  distributeSubscriptionPool,
  inviteMembers,
  leaveTeam,
  removeMember,
} from '@/lib/services/subscriptions'

async function checkout(userId: string, input: unknown): Promise<ActionResult<{ url?: string }>> {
  if (!(await rateLimit(`checkout:${userId}`, 20, 3600))) throw new ServiceError('Too many checkout attempts. Please wait a little and try again.')
  const referral = (await cookies()).get(REFERRAL_COOKIE)?.value ?? null
  const result = await startSubscriptionCheckout(userId, input, referral)
  return result.kind === 'redirect' ? { ok: true, data: { url: result.url } } : { ok: true }
}

/** Personal Grove Plus: monthly or annual. Returns the Paystack URL to redirect to. */
export async function subscribeAction(plan: 'monthly' | 'annual'): Promise<ActionResult<{ url?: string }>> {
  return runAction(async () => {
    const user = await assertUser()
    return checkout(user.id, { plan })
  })
}

export async function cancelPlusAction(): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await cancelPersonalSubscription(user.id)
    revalidatePath('/plus')
    return { ok: true, message: 'Renewal reminders stopped. You keep access until the end of the period you paid for.' }
  })
}

export async function createTeamAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await createOrganization(user.id, form.get('name'))
    revalidatePath('/teams')
    return { ok: true, message: 'Team created. Choose how many seats you need to activate it.' }
  })
}

export async function buySeatsAction(organizationId: string, _prev: ActionResult<{ url?: string }> | null, form: FormData): Promise<ActionResult<{ url?: string }>> {
  return runAction(async () => {
    const user = await assertUser()
    return checkout(user.id, { plan: 'team', organizationId, seats: form.get('seats') })
  })
}

export async function inviteMembersAction(organizationId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`team-invite:${user.id}`, 30, 3600))) throw new ServiceError('You’ve sent a lot of invites. Please try again later.')
    const n = await inviteMembers(user.id, organizationId, form.get('emails'))
    revalidatePath('/teams')
    return { ok: true, message: n ? `Invited ${n} ${n === 1 ? 'person' : 'people'}.` : 'Everyone on that list was already invited.' }
  })
}

export async function removeMemberAction(organizationId: string, memberId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await removeMember(user.id, organizationId, memberId)
    revalidatePath('/teams')
    return { ok: true, message: 'Removed from the team.' }
  })
}

export async function acceptInviteAction(memberId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await acceptInvite(user, memberId)
    revalidatePath('/teams')
    return { ok: true, message: 'You’ve joined the team. Every Plus course is now open to you.' }
  })
}

export async function leaveTeamAction(memberId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await leaveTeam(user.id, memberId)
    revalidatePath('/teams')
    return { ok: true, message: 'You left the team.' }
  })
}

export async function distributePoolAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['admin'])
    const { pool, instructors } = await distributeSubscriptionPool(user.id, form.get('month'))
    revalidatePath('/admin/subscriptions')
    return { ok: true, message: `Distributed ₦${(pool / 100).toLocaleString('en-NG')} to ${instructors} instructor${instructors === 1 ? '' : 's'}.` }
  })
}
