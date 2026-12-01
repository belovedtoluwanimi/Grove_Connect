import { NextResponse, type NextRequest } from 'next/server'
import { fetchProfile, isProvider } from '@/lib/auth/oauth'
import { getCurrentUser, startSession } from '@/lib/auth/session'
import { resolveOAuthUser } from '@/lib/services/auth'
import { ServiceError } from '@/lib/services/errors'
import { safeEqual } from '@/lib/auth/crypto'
import { safeRedirectPath } from '@/lib/media'
import { env } from '@/lib/env'

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const fail = (code = 'oauth') => NextResponse.redirect(new URL(`/login?error=${code}`, env.appUrl))
  if (!isProvider(provider)) return fail()
  const providerError = request.nextUrl.searchParams.get('error')
  if (providerError) {
    console.error('OAuth callback failed', provider, `provider returned error: ${providerError}`)
    return fail(providerError === 'access_denied' ? 'oauth_cancelled' : 'oauth')
  }
  const raw = request.cookies.get('gc_oauth')?.value
  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')
  if (!raw || !code || !state) {
    console.error('OAuth callback failed', provider, !raw ? 'state cookie missing (different host or cookies blocked?)' : 'code/state missing')
    return fail('oauth_session')
  }
  let stored: { state: string; verifier: string; next: string; link: boolean }
  try {
    stored = JSON.parse(raw)
  } catch {
    return fail('oauth_session')
  }
  if (!safeEqual(stored.state, state)) {
    console.error('OAuth callback failed', provider, 'state mismatch')
    return fail('oauth_session')
  }
  try {
    const profile = await fetchProfile(provider, code, stored.verifier)
    const current = stored.link ? await getCurrentUser() : null
    const userId = await resolveOAuthUser(profile, current?.id)
    if (!current) await startSession(userId)
    const destination = stored.link ? '/settings?tab=security&connected=1' : safeRedirectPath(stored.next, '/dashboard')
    const response = NextResponse.redirect(new URL(destination, env.appUrl))
    response.cookies.delete({ name: 'gc_oauth', path: '/api/auth/oauth' })
    return response
  } catch (error) {
    if (error instanceof ServiceError && /verified email/.test(error.message)) return fail('oauth_email')
    console.error('OAuth callback failed', provider, error instanceof Error ? error.message : error)
    return fail()
  }
}
