/**
 * Gives an existing account the admin role (admins can review courses, process payouts, etc.).
 * The person must have signed up first.
 *   npm run make-admin -- someone@example.com
 */
import 'dotenv/config'
import { Pool } from 'pg'

async function main() {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email || !email.includes('@')) {
    console.error('Usage: npm run make-admin -- <email>')
    process.exit(1)
  }
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    const { rows } = await pool.query<{ email: string; role: string }>(
      `update users set role = 'admin', updated_at = now() where lower(email) = $1 returning email, role`,
      [email],
    )
    if (rows.length === 0) {
      console.error(`No account found for ${email}. Ask them to sign up first, then run this again.`)
      process.exit(1)
    }
    console.info(`${rows[0].email} is now an admin.`)
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
