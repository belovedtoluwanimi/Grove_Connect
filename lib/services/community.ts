import { z } from 'zod'
import { db } from '@/lib/db'
import { contactMessages, waitlistEntries } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { sendEmail } from '@/lib/email'
import { ServiceError } from './errors'
import { emailSchema } from './auth'

import { CONTACT_TOPICS } from '@/lib/contact-topics'
export { CONTACT_TOPICS }

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: emailSchema,
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(10, 'Tell us a little more (10+ characters)').max(5000),
})

export async function submitContact(input: unknown) {
  const parsed = contactSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError('Check the highlighted fields.', 'invalid', z.flattenError(parsed.error).fieldErrors as Record<string, string[]>)
  await db.insert(contactMessages).values(parsed.data)
  const inbox = env.contactInbox
  if (inbox) {
    await sendEmail({
      to: inbox,
      replyTo: parsed.data.email,
      subject: `[Contact] ${parsed.data.topic} — ${parsed.data.name}`,
      title: parsed.data.topic,
      paragraphs: [`From: ${parsed.data.name} <${parsed.data.email}>`, parsed.data.message],
    })
  }
}

export async function joinWaitlist(list: 'mentorship' | 'community', emailInput: unknown) {
  const email = emailSchema.safeParse(emailInput)
  if (!email.success) throw new ServiceError('Enter a valid email address.')
  await db.insert(waitlistEntries).values({ list, email: email.data }).onConflictDoNothing()
}
