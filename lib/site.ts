/** Public brand facts, shared by pages, metadata and structured data. */
export const SITE = {
  name: 'Grove Connect',
  tagline: 'Learn, create and teach',
  description:
    'Grove Connect is a creator and technology learning community from Kwara, Nigeria. Take practical courses on Grove Academy, watch free lessons on Grove+, and teach what you know — paid in naira.',
  url: (process.env.NEXT_PUBLIC_APP_URL ?? 'https://grove-connect.vercel.app').replace(/\/+$/, ''),
  location: 'Oko Erin, Kwara State, Nigeria',
  founded: '2025',
  email: 'groveconn3ct22@gmail.com',
  careersEmail: 'careers@groveconnect.com',
  partnersEmail: 'partners@groveconnect.com',
  social: {
    youtube: 'https://www.youtube.com/@GroveConnect',
    twitter: 'https://twitter.com/groveconnect',
    instagram: 'https://instagram.com/groveconnect',
    linkedin: 'https://linkedin.com/company/groveconnect',
  },
  discordUrl: process.env.NEXT_PUBLIC_DISCORD_URL || null,
} as const
