import { afterAll, beforeEach } from 'vitest'
import { sql } from 'drizzle-orm'
import { closeDb, db } from '@/lib/db'

beforeEach(async () => {
  await db.execute(sql`truncate table users, courses, orders, payment_events, rate_limits, contact_messages, waitlist_entries, audit_logs restart identity cascade`)
})

afterAll(async () => {
  await closeDb()
})
