import { env } from '@/lib/env'

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function GitHubLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="currentColor">
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  )
}

const PROVIDERS = [
  { id: 'google', label: 'Continue with Google', Logo: GoogleLogo, cls: 'bg-white text-[#1f1f1f] hover:bg-white/90' },
  { id: 'github', label: 'Continue with GitHub', Logo: GitHubLogo, cls: 'border border-current/25 hover:border-current/60' },
] as const

/**
 * Social sign-in. A provider appears once its keys are set on the server (see .env.example).
 * In development, a missing Google configuration is shown as a note so it isn't silently absent.
 */
export function OAuthButtons({ next }: { next?: string }) {
  const enabled = PROVIDERS.filter((p) => env.oauth(p.id))
  const showGoogleHint = !env.isProduction && !env.oauth('google')
  if (enabled.length === 0 && !showGoogleHint) return null
  return (
    <div className="space-y-3">
      {enabled.map(({ id, label, Logo, cls }) => (
        <a
          key={id}
          href={`/api/auth/oauth/${id}${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className={`flex h-12 w-full items-center justify-center gap-3 rounded-full text-sm font-semibold transition-colors ${cls}`}
        >
          <Logo />
          {label}
        </a>
      ))}
      {showGoogleHint && (
        <p className="rounded-2xl border border-dashed border-sun-500/50 px-4 py-3 text-xs leading-relaxed text-sun-400">
          <strong className="font-semibold">Google sign-in is off</strong> because <code className="font-mono">GOOGLE_CLIENT_ID</code> and <code className="font-mono">GOOGLE_CLIENT_SECRET</code> aren’t set.
          Add them to <code className="font-mono">.env.local</code> (see <code className="font-mono">.env.example</code>) and restart. This note only shows in development.
        </p>
      )}
      {enabled.length > 0 && (
        <div className="flex items-center gap-3 py-2 text-xs text-mute">
          <span className="h-px flex-1 bg-current/15" /> or with email <span className="h-px flex-1 bg-current/15" />
        </div>
      )}
    </div>
  )
}
