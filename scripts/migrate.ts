/**
 * Applies SQL migrations from ./drizzle to DATABASE_URL.
 * Use Neon's *direct* (non-pooled) connection string for migrations.
 *   DATABASE_URL=... npm run db:migrate
 */
import 'dotenv/config'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

async function main() {
  // Vercel's Neon integration also provides a direct (non-pooled) URL, which is preferred for DDL.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set — add it in Vercel → Settings → Environment Variables')
  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    await migrate(drizzle(pool), { migrationsFolder: './drizzle' })
    console.info('Migrations applied.')
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
