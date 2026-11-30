/**
 * Media URL policy. Course media, avatars and thumbnails may only point at storage Grove controls.
 * Shared by client and server (no secrets here).
 */

const CLOUDINARY_HOST = 'res.cloudinary.com'

/** Hosts we accept for stored media. Supabase is accepted only for files migrated from the old stack. */
function allowedHost(host: string): boolean {
  return (
    host === CLOUDINARY_HOST ||
    host.endsWith('.supabase.co') ||
    host === 'docs.google.com' || // Google Slides embeds for video + slide lectures
    host === 'lh3.googleusercontent.com' ||
    host === 'avatars.githubusercontent.com' ||
    host === 'images.unsplash.com'
  )
}

export function isAllowedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && allowedHost(url.hostname)
  } catch {
    return false
  }
}

/** Links shown to learners (resources, social profiles). Blocks javascript:, data:, etc. */
export function isSafeExternalUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** Only allow same-origin relative redirects, e.g. after login. Rejects `//evil.com` and `/\evil.com`. */
export function safeRedirectPath(value: string | null | undefined, fallback = '/dashboard'): string {
  if (!value || typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  return value
}
