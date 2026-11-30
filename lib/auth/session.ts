import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { and, eq, gt, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { sessions, users, type Role, type User } from '@/lib/db/schema'
import { randomToken, sha256 } from './crypto'
import { env } from '@/lib/env'

export const SESSION_COOKIE = 'gc_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export type SessionUser = Pick<
  User,
  'id' | 'email' | 'fullName' | 'avatarUrl' | 'role' | 'twoFactorEnabled' | 'kycStatus' | 'preferences' | 'headline'
>

export async function requestMeta() {
  const h = await headers()
  const forwarded = h.get('x-forwarded-for')
  return {
    ip: (forwarded?.split(',')[0] ?? h.get('x-real-ip') ?? 'unknown').trim(),
    userAgent: h.get('user-agent')?.slice(0, 300) ?? null,
  }
}

/** Creates a DB session and sets the httpOnly cookie. Call only from Server Actions or Route Handlers. */
export async function startSession(userId: string) {
  const token = randomToken()
  const meta = await requestMeta()
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await db.insert(sessions).values({ id: sha256(token), userId, expiresAt, ipAddress: meta.ip, userAgent: meta.userAgent })
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
  // Opportunistic cleanup of expired sessions for this user.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())))
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)))
  jar.delete(SESSION_COOKIE)
}

/** Signs the user out everywhere except (optionally) the current device. */
export async function endOtherSessions(userId: string) {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  const current = token ? sha256(token) : ''
  const all = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))
  for (const s of all) if (s.id !== current) await db.delete(sessions).where(eq(sessions.id, s.id))
}

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return null
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      role: users.role,
      twoFactorEnabled: users.twoFactorEnabled,
      kycStatus: users.kycStatus,
      preferences: users.preferences,
      headline: users.headline,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1)
  return row ?? null
})

export async function requireUser(returnTo?: string): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : '/login')
  return user
}

/** Page-level role guard. Admins pass every role check. */
export async function requireRole(roles: Role[], returnTo?: string): Promise<SessionUser> {
  const user = await requireUser(returnTo)
  if (user.role !== 'admin' && !roles.includes(user.role)) redirect('/dashboard?denied=1')
  return user
}

export class AuthError extends Error {
  constructor(message = 'You need to sign in to do that.') {
    super(message)
  }
}

/** For Server Actions / Route Handlers: throws instead of redirecting. */
export async function assertUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) throw new AuthError()
  if (roles && user.role !== 'admin' && !roles.includes(user.role)) throw new AuthError('You do not have permission to do that.')
  return user
}
