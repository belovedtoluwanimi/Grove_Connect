import 'server-only'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'
import { env } from '@/lib/env'

export type Database = NodePgDatabase<typeof schema>
/** Either the root db handle or a transaction — services accept both. */
export type Executor = Database | Parameters<Parameters<Database['transaction']>[0]>[0]

const globalForDb = globalThis as unknown as { groveDb?: Database; grovePool?: Pool }

function createDb(): Database {
  // Neon: use the *pooled* connection string (host contains "-pooler") on Vercel.
  const pool = new Pool({
    connectionString: env.databaseUrl,
    max: env.isProduction ? 5 : 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  })
  globalForDb.grovePool = pool
  return drizzle(pool, { schema, casing: 'snake_case' })
}

/** Lazily created so importing this module never opens a connection during `next build`. */
export function getDb(): Database {
  if (!globalForDb.groveDb) globalForDb.groveDb = createDb()
  return globalForDb.groveDb
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver)
  },
})

export async function closeDb() {
  await globalForDb.grovePool?.end()
  globalForDb.groveDb = undefined
  globalForDb.grovePool = undefined
}

export { schema }
