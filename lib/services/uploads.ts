import { createHash } from 'node:crypto'
import { env } from '@/lib/env'
import { ServiceError } from './errors'

export const UPLOAD_KINDS = {
  avatar: { resourceType: 'image', formats: 'jpg,jpeg,png,webp,avif', maxBytes: 5 * 1024 * 1024 },
  image: { resourceType: 'image', formats: 'jpg,jpeg,png,webp,avif', maxBytes: 10 * 1024 * 1024 },
  video: { resourceType: 'video', formats: 'mp4,webm,mov,m4v', maxBytes: 2 * 1024 * 1024 * 1024 },
  document: { resourceType: 'raw', formats: 'pdf,zip,ppt,pptx,doc,docx,txt,md,key', maxBytes: 100 * 1024 * 1024 },
  caption: { resourceType: 'raw', formats: 'vtt,srt', maxBytes: 2 * 1024 * 1024 },
} as const

export type UploadKind = keyof typeof UPLOAD_KINDS

/**
 * Cloudinary request signature: SHA-1 of the alphabetically sorted params (excluding file,
 * cloud_name, resource_type and api_key) joined as key=value with '&', followed by the API secret.
 */
export function cloudinarySignature(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return createHash('sha1').update(toSign + apiSecret).digest('hex')
}

export function isUploadConfigured() {
  return Boolean(env.cloudinary)
}

/** Signs a direct browser→Cloudinary upload, scoped to a per-user folder and an allow-list of formats. */
export function signUpload(user: { id: string; role: string }, kind: UploadKind) {
  const config = env.cloudinary
  if (!config) throw new ServiceError('File uploads are not configured yet.', 'uploads_unconfigured')
  if (kind !== 'avatar' && user.role === 'student') throw new ServiceError('Only tutors can upload course files.', 'forbidden')
  const spec = UPLOAD_KINDS[kind]
  const params = {
    allowed_formats: spec.formats,
    folder: kind === 'avatar' ? `grove/avatars/${user.id}` : `grove/courses/${user.id}`,
    timestamp: Math.floor(Date.now() / 1000),
  }
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/${spec.resourceType}/upload`,
    apiKey: config.apiKey,
    signature: cloudinarySignature(params, config.apiSecret),
    maxBytes: spec.maxBytes,
    ...params,
  }
}

/** Accepts only URLs that point at this account's Cloudinary storage. */
export function isOwnCloudinaryUrl(url: string) {
  const config = env.cloudinary
  if (!config) return false
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname === 'res.cloudinary.com' && u.pathname.startsWith(`/${config.cloudName}/`)
  } catch {
    return false
  }
}
