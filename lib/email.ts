import { Resend } from 'resend'
import { env } from '@/lib/env'

export function isEmailConfigured() {
  return Boolean(env.email)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f3f1ea;font-family:Helvetica,Arial,sans-serif;color:#0b0c0b">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px">
    <p style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#0e7a52;margin:0 0 24px">Grove Connect</p>
    <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">${escapeHtml(title)}</h1>
    ${body}
    <p style="font-size:12px;color:#6b6f6a;margin-top:40px">If you didn't expect this email you can ignore it.</p>
  </div></body></html>`
}

type Mail = { to: string; subject: string; title: string; paragraphs: string[]; code?: string; action?: { label: string; url: string }; replyTo?: string }

/**
 * Sends a transactional email. In development without Resend configured, the message is printed
 * to the server console so flows (2FA, password reset) remain testable. In production a missing
 * configuration is an error.
 */
export async function sendEmail(mail: Mail): Promise<{ ok: boolean; error?: string }> {
  const body =
    mail.paragraphs.map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${escapeHtml(p)}</p>`).join('') +
    (mail.code ? `<p style="font-size:34px;letter-spacing:.3em;font-weight:700;margin:24px 0">${escapeHtml(mail.code)}</p>` : '') +
    (mail.action
      ? `<p style="margin:24px 0"><a href="${escapeHtml(mail.action.url)}" style="background:#0b0c0b;color:#f3f1ea;padding:12px 20px;text-decoration:none;font-weight:600">${escapeHtml(mail.action.label)}</a></p>`
      : '')
  const config = env.email
  if (!config) {
    if (env.isProduction) return { ok: false, error: 'Email delivery is not configured.' }
    console.info(`[dev email] to=${mail.to} subject="${mail.subject}"${mail.code ? ` code=${mail.code}` : ''}${mail.action ? ` link=${mail.action.url}` : ''}`)
    return { ok: true }
  }
  const resend = new Resend(config.apiKey)
  const { error } = await resend.emails.send({
    from: config.from,
    to: mail.to,
    subject: mail.subject,
    html: layout(mail.title, body),
    replyTo: mail.replyTo,
  })
  if (error) {
    console.error('Email send failed', error.name)
    return { ok: false, error: 'We could not send the email. Please try again shortly.' }
  }
  return { ok: true }
}
