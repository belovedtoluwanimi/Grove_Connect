import 'server-only'
import { env } from '@/lib/env'

export type Integration = {
  key: string
  name: string
  enabled: boolean
  /** What stops working while this is off. */
  impact: string
  /** Environment variables to set. */
  vars: string[]
  /** URLs that must be registered with the provider, if any. */
  urls?: { label: string; value: string }[]
}

/** Which optional services are configured, for the admin setup panel. Never exposes secret values. */
export function integrationStatus(): Integration[] {
  const app = env.appUrl
  return [
    {
      key: 'google',
      name: 'Google sign-in',
      enabled: Boolean(env.oauth('google')),
      impact: 'The “Continue with Google” button is hidden on sign-in and sign-up.',
      vars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      urls: [
        { label: 'Authorised redirect URI', value: `${app}/api/auth/oauth/google/callback` },
        { label: 'Authorised JavaScript origin', value: app },
      ],
    },
    {
      key: 'github',
      name: 'GitHub sign-in',
      enabled: Boolean(env.oauth('github')),
      impact: 'The “Continue with GitHub” button is hidden. Optional.',
      vars: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
      urls: [{ label: 'Authorization callback URL', value: `${app}/api/auth/oauth/github/callback` }],
    },
    {
      key: 'paystack',
      name: 'Paystack payments',
      enabled: Boolean(env.paystackSecretKey),
      impact: 'Paid courses can’t be bought; checkout shows “Payments are not configured yet”. Bank lookups for tutor payouts also need it.',
      vars: ['PAYSTACK_SECRET_KEY'],
      urls: [
        { label: 'Webhook URL', value: `${app}/api/webhooks/paystack` },
        { label: 'Callback URL', value: `${app}/checkout/complete` },
      ],
    },
    {
      key: 'cron',
      name: 'Scheduled reminder emails',
      enabled: Boolean(env.cronSecret),
      impact: 'No abandoned-checkout reminders, “keep going” nudges or Grove Plus renewal reminders are sent. The daily job in vercel.json is refused without it.',
      vars: ['CRON_SECRET'],
    },
    {
      key: 'cloudinary',
      name: 'Cloudinary uploads',
      enabled: Boolean(env.cloudinary),
      impact: 'Tutors can’t upload course images or videos (so no course can be submitted), and nobody can upload a profile photo.',
      vars: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    },
    {
      key: 'email',
      name: env.email?.transport.kind === 'resend' ? 'Email (Resend)' : 'Email (Gmail / SMTP)',
      enabled: Boolean(env.email),
      impact: 'Password-reset and two-step verification emails can’t be sent. Use a Gmail address with an app password (no domain needed), or Resend with your own domain.',
      vars: env.email?.transport.kind === 'resend' ? ['RESEND_API_KEY', 'EMAIL_FROM'] : ['SMTP_USER', 'SMTP_PASSWORD'],
    },
    {
      key: 'contact',
      name: 'Contact inbox forwarding',
      enabled: Boolean(env.contactInbox && env.email),
      impact: 'Contact-form messages are still saved in Admin → Inbox, but aren’t also emailed to you.',
      vars: ['CONTACT_INBOX'],
    },
    {
      key: 'ai',
      name: 'AI study assistant',
      enabled: Boolean(env.openai),
      impact: 'The “AI tutor” tab in lessons is hidden and automated course moderation is skipped. Optional.',
      vars: ['OPENAI_API_KEY'],
    },
  ]
}
