import { env } from '@/lib/env'

const PROVIDERS = [
  { id: 'google', label: 'Continue with Google' },
  { id: 'github', label: 'Continue with GitHub' },
] as const

/** Renders only the providers that are configured on the server. */
export function OAuthButtons({ next }: { next?: string }) {
  const enabled = PROVIDERS.filter((p) => env.oauth(p.id))
  if (enabled.length === 0) return null
  return (
    <div className="space-y-3">
      {enabled.map((p) => (
        <a key={p.id} href={`/api/auth/oauth/${p.id}${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="flex h-11 w-full items-center justify-center border border-current/25 text-sm hover:border-current/60">
          {p.label}
        </a>
      ))}
      <div className="flex items-center gap-3 py-2 text-xs text-mute">
        <span className="h-px flex-1 bg-current/15" /> or with email <span className="h-px flex-1 bg-current/15" />
      </div>
    </div>
  )
}
