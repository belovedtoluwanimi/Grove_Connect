import { describe, expect, it } from 'vitest'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { users } from '@/lib/db/schema'
import { hashPassword, verifyPassword } from '@/lib/auth/crypto'
import { logIn, signUp, issueEmailCode, verifyEmailCode, requestPasswordReset, resetPassword } from '@/lib/services/auth'
import { authTokens } from '@/lib/db/schema'
import { sha256 } from '@/lib/auth/crypto'
import { makeUser } from './factories'

describe('passwords', () => {
  it('hashes with scrypt and verifies', async () => {
    const hash = await hashPassword('s3cret-pass')
    expect(hash.startsWith('scrypt$')).toBe(true)
    expect((await verifyPassword('s3cret-pass', hash)).valid).toBe(true)
    expect((await verifyPassword('wrong', hash)).valid).toBe(false)
  })
  it('accepts migrated Supabase bcrypt hashes and flags them for rehash', async () => {
    const legacy = await bcrypt.hash('legacy-pass', 10)
    expect(await verifyPassword('legacy-pass', legacy)).toEqual({ valid: true, needsRehash: true })
  })
})

describe('sign up and log in', () => {
  it('creates students by default and rejects duplicate emails case-insensitively', async () => {
    const user = await signUp({ fullName: 'Ada Obi', email: 'Ada@Example.com', password: 'longenough1' })
    expect(user.role).toBe('student')
    await expect(signUp({ fullName: 'Ada', email: 'ada@example.com', password: 'longenough1' })).rejects.toThrow(/already exists/)
  })
  it('can never self-assign admin', async () => {
    const user = await signUp({ fullName: 'Tutor', email: 't@example.com', password: 'longenough1', asTutor: true, ...({ role: 'admin' } as object) })
    expect(user.role).toBe('tutor')
  })
  it('rejects wrong passwords with a generic message', async () => {
    await signUp({ fullName: 'Ada Obi', email: 'a@example.com', password: 'longenough1' })
    await expect(logIn('a@example.com', 'nope')).rejects.toThrow(/not right/)
    await expect(logIn('missing@example.com', 'nope')).rejects.toThrow(/not right/)
  })
  it('upgrades legacy bcrypt hashes on successful login', async () => {
    const u = await makeUser('student', { passwordHash: await bcrypt.hash('legacy-pass', 10) })
    expect(await logIn(u.email, 'legacy-pass')).toEqual({ kind: 'session', userId: u.id })
    const [after] = await db.select().from(users).where(eq(users.id, u.id))
    expect(after.passwordHash?.startsWith('scrypt$')).toBe(true)
  })
})

describe('two-factor', () => {
  it('requires an emailed code when enabled, and codes are single use', async () => {
    const u = await makeUser('tutor', { twoFactorEnabled: true })
    const outcome = await logIn(u.email, 'correct horse battery')
    expect(outcome.kind).toBe('two_factor')
    if (outcome.kind !== 'two_factor') return
    // Replace the code with a known one so the test can submit it.
    await db.update(authTokens).set({ secretHash: sha256('123456') }).where(eq(authTokens.id, outcome.challengeId))
    await expect(verifyEmailCode(outcome.challengeId, '000000', 'two_factor_login')).rejects.toThrow(/not right/)
    expect(await verifyEmailCode(outcome.challengeId, '123456', 'two_factor_login')).toBe(u.id)
    await expect(verifyEmailCode(outcome.challengeId, '123456', 'two_factor_login')).rejects.toThrow()
  })
  it('locks a challenge after 5 wrong attempts, even if the right code follows', async () => {
    const u = await makeUser()
    const id = await issueEmailCode(u.id, u.email, 'two_factor_enable')
    await db.update(authTokens).set({ secretHash: sha256('654321') }).where(eq(authTokens.id, id))
    for (let i = 0; i < 5; i++) await expect(verifyEmailCode(id, '111111', 'two_factor_enable')).rejects.toThrow()
    await expect(verifyEmailCode(id, '654321', 'two_factor_enable')).rejects.toThrow(/expired|too many/)
  })
  it('enabling 2FA through a verified code sets the flag', async () => {
    const u = await makeUser()
    const id = await issueEmailCode(u.id, u.email, 'two_factor_enable')
    await db.update(authTokens).set({ secretHash: sha256('222222') }).where(eq(authTokens.id, id))
    await verifyEmailCode(id, '222222', 'two_factor_enable')
    const [after] = await db.select().from(users).where(eq(users.id, u.id))
    expect(after.twoFactorEnabled).toBe(true)
  })
})

describe('password reset', () => {
  it('works once with a valid token and invalidates it afterwards', async () => {
    const u = await makeUser()
    await requestPasswordReset(u.email)
    const [token] = await db.select().from(authTokens).where(eq(authTokens.userId, u.id))
    await db.update(authTokens).set({ secretHash: sha256('known-token') }).where(eq(authTokens.id, token.id))
    await resetPassword('known-token', 'a brand new password')
    expect((await logIn(u.email, 'a brand new password')).kind).toBe('session')
    await expect(resetPassword('known-token', 'another password')).rejects.toThrow(/invalid or has expired/)
  })
  it('does not reveal whether an email exists', async () => {
    await expect(requestPasswordReset('nobody@example.com')).resolves.toBeUndefined()
  })
})
