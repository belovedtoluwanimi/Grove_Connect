import { and, desc, eq, isNull } from 'drizzle-orm'
import { db, type Executor } from '@/lib/db'
import { notifications, users } from '@/lib/db/schema'

type NewNotification = { userId: string; title: string; message: string; type?: 'info' | 'success' | 'warning'; link?: string }

export async function notify(input: NewNotification | NewNotification[], executor: Executor = db) {
  const rows = Array.isArray(input) ? input : [input]
  if (rows.length) await executor.insert(notifications).values(rows.map((r) => ({ ...r, type: r.type ?? 'info' })))
}

export async function notifyAdmins(input: Omit<NewNotification, 'userId'>, executor: Executor = db) {
  const admins = await executor.select({ id: users.id }).from(users).where(eq(users.role, 'admin'))
  await notify(admins.map((a) => ({ ...input, userId: a.id })), executor)
}

export async function listNotifications(userId: string, limit = 20) {
  return db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(limit)
}

export async function unreadCount(userId: string) {
  const rows = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
  return rows.length
}

export async function markNotificationsRead(userId: string, id?: string) {
  const conditions = [eq(notifications.userId, userId), isNull(notifications.readAt)]
  if (id) conditions.push(eq(notifications.id, id))
  await db.update(notifications).set({ readAt: new Date() }).where(and(...conditions))
}
