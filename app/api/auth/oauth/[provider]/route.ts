import { NextResponse, type NextRequest } from 'next/server'
import { buildAuthorizeUrl, isProvider } from '@/lib/auth/oauth'
import { safeRedirectPath } from '@/lib/media'
import { env } from '@/lib/env'

/** Starts the OAuth flow. `?link=1` connects the provider to the signed-in account instead. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  if (!isProvider(provider)) return NextResponse.json({ error: 'Unknown provider' }, { status: 404 })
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
