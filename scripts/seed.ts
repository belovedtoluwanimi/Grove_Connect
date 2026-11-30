/**
 * Fills a *local* database with demo accounts and two published courses so every flow can be tried
 * without uploads or payments configured. Safe to run repeatedly.
 *   npm run db:seed
 *
 * Demo logins (password for all: grove-demo-123):
 *   admin@demo.grove   tutor@demo.grove   student@demo.grove
 *
 * Refuses to run against a non-local database unless SEED_ALLOW_REMOTE=1, so demo accounts with a
 * published password never end up on the live site by accident.
 */
import 'dotenv/config'
import { Pool } from 'pg'
import { hashPassword } from '../lib/auth/crypto'

const PASSWORD = 'grove-demo-123'
const IMAGE = 'https://res.cloudinary.com/dxozkyy38/video/upload/so_10,q_auto,w_1200/v1768489223/New_week_new_grind_Mondays_are_not_just_the_start_of_the_week_they_re_the_start_of_new_oppor_cw27pr.jpg'

const article = (id: string, title: string, text: string, isFreePreview = false) => ({ id, title, type: 'article', content: `<p>${text}</p>`, resources: [], isFreePreview })

const COURSES = [
  {
    slug: 'mobile-video-editing-demo',
    title: 'Mobile Video Editing for Creators',
    subtitle: 'Shoot and edit scroll-stopping videos with just your phone',
    category: 'Video & Film',
    price: 0,
    curriculum: [
      { id: 's1', title: 'Getting started', items: [article('l1', 'Welcome', 'Set up your phone and plan your first video.', true), article('l2', 'Framing basics', 'Rule of thirds, headroom and leading lines.')] },
      {
        id: 's2',
        title: 'Editing',
        items: [
          article('l3', 'Cutting to music', 'Cut on the beat and vary shot length.'),
          { id: 'l4', title: 'Check your knowledge', type: 'quiz', resources: [], quizData: [{ id: 'q1', question: 'Where should you cut?', options: ['On the beat', 'Randomly'], correctIndex: 0 }] },
          article('l5', 'Exporting', 'Export at 1080p and keep the bitrate high.'),
        ],
      },
    ],
  },
  {
    slug: 'brand-design-basics-demo',
    title: 'Brand Design Basics',
    subtitle: 'Logos, colour and type that make small businesses look big',
    category: 'Design',
    price: 1_500_000, // ₦15,000 in kobo
    curriculum: [
      { id: 's1', title: 'Foundations', items: [article('l1', 'What a brand is', 'A brand is a promise, repeated.', true), article('l2', 'Colour', 'Pick one strong colour and two quiet ones.')] },
      { id: 's2', title: 'Practice', items: [article('l3', 'Type pairing', 'One display face, one text face.'), article('l4', 'Logo sketches', 'Fifty sketches before one vector.'), article('l5', 'Presenting work', 'Show the thinking, not just the logo.')] },
    ],
  },
]

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const host = new URL(url).hostname
  if (!['localhost', '127.0.0.1', '::1'].includes(host) && process.env.SEED_ALLOW_REMOTE !== '1') {
    throw new Error(`Refusing to seed ${host}. Demo accounts use a public password. Set SEED_ALLOW_REMOTE=1 if you really mean it.`)
  }
  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    const hash = await hashPassword(PASSWORD)
    const ids: Record<string, string> = {}
    for (const [role, name] of [['admin', 'Demo Admin'], ['tutor', 'Demo Tutor'], ['student', 'Demo Student']] as const) {
      const email = `${role}@demo.grove`
      const { rows } = await pool.query<{ id: string }>(
        `insert into users (email, email_verified_at, password_hash, full_name, role)
         values ($1, now(), $2, $3, $4)
         on conflict (lower(email)) do update set role = excluded.role
         returning id`,
        [email, hash, name, role],
      )
      ids[role] = rows[0].id
    }
    for (const c of COURSES) {
      await pool.query(
        `insert into courses (instructor_id, slug, title, subtitle, description, category, thumbnail_url, status, price_amount, objectives, prerequisites, curriculum, published_at)
         values ($1, $2, $3, $4, $5, $6, $7, 'published', $8, $9, $10, $11, now())
         on conflict (slug) do nothing`,
        [
          ids.tutor,
          c.slug,
          c.title,
          c.subtitle,
          `${c.subtitle}. A practical, project-based course from a working creator, with short lessons you can finish on a phone and real work to show at the end.`,
          c.category,
          IMAGE,
          c.price,
          JSON.stringify(['Plan a real project', 'Learn the core techniques', 'Avoid common mistakes', 'Finish work you can show']),
          JSON.stringify(['A smartphone or laptop']),
          JSON.stringify(c.curriculum),
        ],
      )
    }
    console.info(`Seeded demo data. Sign in as admin@demo.grove, tutor@demo.grove or student@demo.grove with password "${PASSWORD}".`)
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
