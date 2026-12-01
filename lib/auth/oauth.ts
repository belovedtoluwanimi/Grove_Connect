import { createHash } from 'node:crypto'
import { env } from '@/lib/env'
import { randomToken } from './crypto'
import type { OAuthProfile } from '@/lib/services/auth'

export type Provider = 'google' | 'github'

export function isProvider(value: string): value is Provider {
  return value === 'google' || value === 'github'
}

const CONFIG = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
  },
  github: {
    authorize: 'https://github.com/login/oauth/authorize',
    token: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
  },
} as const

export function callbackUrl(provider: Provider) {
  return `${env.appUrl}/api/auth/oauth/${provider}/callback`
}

export function buildAuthorizeUrl(provider: Provider) {
  const credentials = env.oauth(provider)
  if (!credentials) return null
  const state = randomToken(24)
  const verifier = randomToken(48)
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const url = new URL(CONFIG[provider].authorize)
  url.searchParams.set('client_id', credentials.clientId)
  url.searchParams.set('redirect_uri', callbackUrl(provider))
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', CONFIG[provider].scope)
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  if (provider === 'google') url.searchParams.set('prompt', 'select_account')
  return { url: url.toString(), state, verifier }
}

async function exchangeCode(provider: Provider, code: string, verifier: string): Promise<string> {
  const credentials = env.oauth(provider)!
  const res = await fetch(CONFIG[provider].token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      code,
      redirect_uri: callbackUrl(provider),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string }
  if (!res.ok || !body.access_token) {
    // e.g. invalid_client = wrong client secret; invalid_grant = redirect URI or code problem.
    throw new Error(`OAuth token exchange failed (${res.status} ${body.error ?? 'no error code'}${body.error_description ? `: ${body.error_description}` : ''})`)
  }
  return body.access_token
}

export async function fetchProfile(provider: Provider, code: string, verifier: string): Promise<OAuthProfile> {
  const token = await exchangeCode(provider, code, verifier)
  const auth = { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'grove-connect' }
  if (provider === 'google') {
    const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: auth, signal: AbortSignal.timeout(10_000) })
    const p = (await res.json()) as { sub: string; email?: string; email_verified?: boolean; name?: string; picture?: string }
    if (!res.ok || !p.sub) throw new Error('Could not read Google profile')
    return { provider, providerAccountId: p.sub, email: p.email ?? null, emailVerified: Boolean(p.email_verified), name: p.name ?? '', avatarUrl: p.picture ?? null }
  }
  const [userRes, emailsRes] = await Promise.all([
    fetch('https://api.github.com/user', { headers: auth, signal: AbortSignal.timeout(10_000) }),
    fetch('https://api.github.com/user/emails', { headers: auth, signal: AbortSignal.timeout(10_000) }),
  ])
  const u = (await userRes.json()) as { id: number; name?: string; login: string; avatar_url?: string }
  const emails = emailsRes.ok ? ((await emailsRes.json()) as { email: string; primary: boolean; verified: boolean }[]) : []
  const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified)
  if (!userRes.ok || !u.id) throw new Error('Could not read GitHub profile')
  return { provider, providerAccountId: String(u.id), email: primary?.email ?? null, emailVerified: Boolean(primary), name: u.name || u.login, avatarUrl: u.avatar_url ?? null }
}
