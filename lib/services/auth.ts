import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { authTokens, oauthAccounts, sessions, users, type Role } from '@/lib/db/schema'
import { hashPassword, numericCode, randomToken, safeEqual, sha256, verifyPassword } from '@/lib/auth/crypto'
import { ServiceError } from './errors'
import { sendEmail } from '@/lib/email'
import { env } from '@/lib/env'

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')).pipe(z.string().max(254))
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(128, 'Use at most 128 characters')
export const nameSchema = z.string().trim().min(2, 'Enter your name').max(100)

const signupSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  primaryInterest: z.string().trim().max(100).optional(),
  asTutor: z.boolean().default(false),
})

function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>
}

async function findUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`).limit(1)
  return user
}

export async function signUp(input: z.input<typeof signupSchema>) {
  const parsed = signupSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError('Check the highlighted fields.', 'invalid', fieldErrors(parsed.error))
  const { fullName, email, password, primaryInterest, asTutor } = parsed.data
  if (await findUserByEmail(email)) {
    throw new ServiceError('An account with this email already exists. Sign in instead.', 'exists', { email: ['Already registered'] })
  }
  const role: Role = asTutor ? 'tutor' : 'student'
  const [user] = await db
    .insert(users)
    .values({ fullName, email, passwordHash: await hashPassword(password), primaryInterest: primaryInterest || null, role })
    .returning({ id: users.id, role: users.role })
  return user
}

const DUMMY_HASH = 'scrypt$32768$8$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '=='

export type LoginOutcome = { kind: 'session'; userId: string } | { kind: 'two_factor'; challengeId: string }

export async function logIn(emailInput: string, password: string): Promise<LoginOutcome> {
  const email = emailSchema.safeParse(emailInput)
  if (!email.success || !password) throw new ServiceError('Enter your email and password.')
  const user = await findUserByEmail(email.data)
  // Always do the expensive hash work so response time doesn't reveal whether the email exists.
  const { valid, needsRehash } = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !valid) throw new ServiceError('That email and password combination is not right.', 'invalid_credentials')
  if (needsRehash) await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, user.id))
  if (user.twoFactorEnabled) {
    const challengeId = await issueEmailCode(user.id, user.email, 'two_factor_login')
    return { kind: 'two_factor', challengeId }
  }
  return { kind: 'session', userId: user.id }
}

const CODE_TTL_MS = 10 * 60 * 1000
const MAX_CODE_ATTEMPTS = 5

/** Creates a one-time 6-digit code, emails it, and returns the challenge id (kept in an httpOnly cookie). */
export async function issueEmailCode(userId: string, email: string, purpose: 'two_factor_login' | 'two_factor_enable') {
  const code = numericCode()
  // Invalidate earlier unconsumed codes for the same purpose.
  await db
    .update(authTokens)
    .set({ consumedAt: new Date() })
    .where(and(eq(authTokens.userId, userId), eq(authTokens.purpose, purpose), isNull(authTokens.consumedAt)))
  const [token] = await db
    .insert(authTokens)
    .values({ userId, purpose, secretHash: sha256(code), expiresAt: new Date(Date.now() + CODE_TTL_MS) })
    .returning({ id: authTokens.id })
  const sent = await sendEmail({
    to: email,
    subject: `${code} is your Grove Connect code`,
    title: purpose === 'two_factor_login' ? 'Your sign-in code' : 'Confirm two-step verification',
    paragraphs: ['Enter this code to continue. It expires in 10 minutes.'],
    code,
  })
  if (!sent.ok) throw new ServiceError(sent.error ?? 'Could not send your code.')
  return token.id
}

/** Verifies a code atomically: attempts are counted before comparison, and a code can be used once. */
export async function verifyEmailCode(challengeId: string, code: string, purpose: 'two_factor_login' | 'two_factor_enable'): Promise<string> {
  if (!z.uuid().safeParse(challengeId).success) throw new ServiceError('This code has expired. Request a new one.', 'expired')
  const [token] = await db
    .update(authTokens)
    .set({ attempts: sql`${authTokens.attempts} + 1` })
    .where(
      and(
        eq(authTokens.id, challengeId),
        eq(authTokens.purpose, purpose),
        isNull(authTokens.consumedAt),
        gt(authTokens.expiresAt, new Date()),
        sql`${authTokens.attempts} < ${MAX_CODE_ATTEMPTS}`,
      ),
    )
    .returning()
  if (!token) throw new ServiceError('This code has expired or was tried too many times. Request a new one.', 'expired')
  if (!/^\d{6}$/.test(code.trim()) || !safeEqual(sha256(code.trim()), token.secretHash)) {
    throw new ServiceError('That code is not right.', 'invalid_code')
  }
  const [consumed] = await db
    .update(authTokens)
    .set({ consumedAt: new Date() })
    .where(and(eq(authTokens.id, token.id), isNull(authTokens.consumedAt)))
    .returning({ userId: authTokens.userId })
  if (!consumed) throw new ServiceError('This code was already used.', 'expired')
  if (purpose === 'two_factor_enable') {
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, consumed.userId))
  }
  return consumed.userId
}

export async function disableTwoFactor(userId: string, password: string) {
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId))
  if (user?.passwordHash && !(await verifyPassword(password, user.passwordHash)).valid) {
    throw new ServiceError('Your password is not right.', 'invalid', { password: ['Incorrect password'] })
  }
  await db.update(users).set({ twoFactorEnabled: false }).where(eq(users.id, userId))
}

export async function requestPasswordReset(emailInput: string) {
  const email = emailSchema.safeParse(emailInput)
  if (!email.success) throw new ServiceError('Enter a valid email address.', 'invalid', { email: ['Enter a valid email address'] })
  const user = await findUserByEmail(email.data)
  if (!user) return // Same response either way — don't reveal which emails have accounts.
  const token = randomToken()
  await db.insert(authTokens).values({ userId: user.id, purpose: 'password_reset', secretHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) })
  await sendEmail({
    to: user.email,
    subject: 'Reset your Grove Connect password',
    title: 'Reset your password',
    paragraphs: ['Someone (hopefully you) asked to reset the password for this account. The link expires in one hour.'],
    action: { label: 'Choose a new password', url: `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}` },
  })
}

export async function resetPassword(token: string, password: string) {
  const parsed = passwordSchema.safeParse(password)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid', { password: [parsed.error.issues[0].message] })
  const [row] = await db
    .update(authTokens)
    .set({ consumedAt: new Date() })
    .where(and(eq(authTokens.secretHash, sha256(token)), eq(authTokens.purpose, 'password_reset'), isNull(authTokens.consumedAt), gt(authTokens.expiresAt, new Date())))
    .returning({ userId: authTokens.userId })
  if (!row) throw new ServiceError('This reset link is invalid or has expired. Request a new one.', 'expired')
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data) }).where(eq(users.id, row.userId))
  await db.delete(sessions).where(eq(sessions.userId, row.userId))
  return row.userId
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const parsed = passwordSchema.safeParse(newPassword)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid', { newPassword: [parsed.error.issues[0].message] })
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId))
  // Accounts created through Google/GitHub have no password yet and may set one.
  if (user?.passwordHash && !(await verifyPassword(currentPassword, user.passwordHash)).valid) {
    throw new ServiceError('Your current password is not right.', 'invalid', { currentPassword: ['Incorrect password'] })
  }
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data) }).where(eq(users.id, userId))
}

export type OAuthProfile = { provider: 'google' | 'github'; providerAccountId: string; email: string | null; emailVerified: boolean; name: string; avatarUrl: string | null }

/**
 * Maps an OAuth identity to a Grove user. Links by provider id first, then by *verified* email,
 * then creates a new student account. If `linkToUserId` is set (connecting from Settings), the
 * identity is attached to that user instead.
 */
export async function resolveOAuthUser(profile: OAuthProfile, linkToUserId?: string): Promise<string> {
  const [existing] = await db
    .select({ userId: oauthAccounts.userId })
    .from(oauthAccounts)
    .where(and(eq(oauthAccounts.provider, profile.provider), eq(oauthAccounts.providerAccountId, profile.providerAccountId)))
  if (linkToUserId) {
    if (existing && existing.userId !== linkToUserId) throw new ServiceError('That account is already connected to a different Grove profile.')
    if (!existing) await db.insert(oauthAccounts).values({ provider: profile.provider, providerAccountId: profile.providerAccountId, userId: linkToUserId })
    return linkToUserId
  }
  if (existing) return existing.userId
  if (!profile.email || !profile.emailVerified) throw new ServiceError('Your account does not have a verified email address we can use.')
  return db.transaction(async (tx) => {
    const [byEmail] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${profile.email!.toLowerCase()}`)
    let userId = byEmail?.id
    if (!userId) {
      const [created] = await tx
        .insert(users)
        .values({ email: profile.email!.toLowerCase(), fullName: profile.name || profile.email!.split('@')[0], avatarUrl: profile.avatarUrl, emailVerifiedAt: new Date() })
        .returning({ id: users.id })
      userId = created.id
    }
    await tx.insert(oauthAccounts).values({ provider: profile.provider, providerAccountId: profile.providerAccountId, userId }).onConflictDoNothing()
    return userId
  })
}

export async function becomeTutor(userId: string) {
  await db.update(users).set({ role: 'tutor' }).where(and(eq(users.id, userId), eq(users.role, 'student')))
}
