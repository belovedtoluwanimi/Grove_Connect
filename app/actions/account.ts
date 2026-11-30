'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { users } from '@/lib/db/schema'
import { assertUser } from '@/lib/auth/session'
import { runAction, ServiceError, type ActionResult } from '@/lib/services/errors'
import { isAllowedMediaUrl, isSafeExternalUrl } from '@/lib/media'
import { nameSchema } from '@/lib/services/auth'
import { joinWaitlist, submitContact } from '@/lib/services/community'
import { rateLimit } from '@/lib/rate-limit'
import { requestMeta } from '@/lib/auth/session'

const optionalText = (max: number) => z.string().trim().max(max).transform((v) => v || null)
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => !v || isSafeExternalUrl(v), 'Use a full link starting with https://')
  .transform((v) => v || null)
const handle = z.string().trim().max(100).regex(/^[@A-Za-z0-9_.\-:/]*$/, 'Use a handle or link').transform((v) => v || null)

const profileSchema = z.object({
  fullName: nameSchema,
  headline: optionalText(120),
  bio: optionalText(1500),
  website: optionalUrl,
  socialYoutube: optionalUrl,
  socialLinkedin: optionalUrl,
  socialTwitter: handle,
  socialInstagram: handle,
  nationality: optionalText(60),
  phone: z.string().trim().max(20).regex(/^[+0-9 ()-]*$/, 'Use digits only').transform((v) => v || null),
  avatarUrl: z.string().trim().max(2048).refine((v) => !v || isAllowedMediaUrl(v), 'Upload your photo through Grove').transform((v) => v || null),
})

export async function updateProfileAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    const parsed = profileSchema.safeParse(Object.fromEntries(Object.keys(profileSchema.shape).map((k) => [k, String(form.get(k) ?? '')])))
    if (!parsed.success) throw new ServiceError('Check the highlighted fields.', 'invalid', z.flattenError(parsed.error).fieldErrors as Record<string, string[]>)
    await db.update(users).set(parsed.data).where(eq(users.id, user.id))
    revalidatePath('/', 'layout')
    return { ok: true, message: 'Profile saved.' }
  })
}

const prefsSchema = z.object({
  autoplay: z.boolean(),
  playbackSpeed: z.union([z.literal(0.75), z.literal(1), z.literal(1.25), z.literal(1.5), z.literal(1.75), z.literal(2)]),
  emailCourseUpdates: z.boolean(),
  emailProductNews: z.boolean(),
})

export async function updatePreferencesAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    const parsed = prefsSchema.safeParse({
      autoplay: form.get('autoplay') === 'on',
      playbackSpeed: Number(form.get('playbackSpeed') ?? 1),
      emailCourseUpdates: form.get('emailCourseUpdates') === 'on',
      emailProductNews: form.get('emailProductNews') === 'on',
    })
    if (!parsed.success) throw new ServiceError('Those preferences could not be saved.')
    await db.update(users).set({ preferences: parsed.data }).where(eq(users.id, user.id))
    return { ok: true, message: 'Preferences saved.' }
  })
}

export async function contactAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    if (form.get('website')) return { ok: true, message: 'Thanks — we’ll be in touch.' } // honeypot
    const { ip } = await requestMeta()
    if (!(await rateLimit(`contact:${ip}`, 5, 3600))) throw new ServiceError('You’ve sent a few messages already. Please try again later.')
    await submitContact({ name: form.get('name'), email: form.get('email'), topic: form.get('topic'), message: form.get('message') })
    return { ok: true, message: 'Thanks — your message is with the Grove team. We usually reply within two working days.' }
  })
}

export async function waitlistAction(list: 'mentorship' | 'community', _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { ip } = await requestMeta()
    if (!(await rateLimit(`waitlist:${ip}`, 10, 3600))) throw new ServiceError('Please try again later.')
    await joinWaitlist(list, form.get('email'))
    return { ok: true, message: 'You’re on the list. We’ll email you when it opens.' }
  })
}
