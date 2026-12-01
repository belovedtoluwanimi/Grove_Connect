import { NextResponse, type NextRequest } from 'next/server'
import { buildAuthorizeUrl, isProvider } from '@/lib/auth/oauth'
import { safeRedirectPath } from '@/lib/media'
import { env } from '@/lib/env'

/** Starts the OAuth flow. `?link=1` connects the provider to the signed-in account instead. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  if (!isProvider(provider)) return NextResponse.json({ error: 'Unknown provider' }, { status: 404 })
  // The state cookie must be set on the same host the provider redirects back to (env.appUrl).
  // Visitors arriving via a preview URL or www would otherwise lose it and fail at the callback.
  const canonical = new URL(env.appUrl)
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (env.isProduction && host && host !== canonical.host) {
    return NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, canonical))
  }
  const built = buildAuthorizeUrl(provider)
  if (!built) return NextResponse.redirect(new URL('/login?error=oauth', env.appUrl))
  const next = safeRedirectPath(request.nextUrl.searchParams.get('next'), '/dashboard')
  const link = request.nextUrl.searchParams.get('link') === '1'
  const response = NextResponse.redirect(built.url)
  response.cookies.set('gc_oauth', JSON.stringify({ state: built.state, verifier: built.verifier, next, link }), {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/auth/oauth',
    maxAge: 600,
  })
  return response
}
