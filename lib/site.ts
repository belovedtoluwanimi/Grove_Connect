/** Public brand facts, shared by pages, metadata and structured data. */
export const SITE = {
  name: 'Grove Connect',
  tagline: 'Practical online courses',
  description:
    'Practical online courses in development, design, video, content creation, marketing and business. Preview lessons free, learn at your own pace, keep lifetime access and earn a verifiable certificate.',
  url: (process.env.NEXT_PUBLIC_APP_URL ?? 'https://grove-connect.vercel.app').replace(/\/+$/, ''),
  email: 'groveconn3ct22@gmail.com',
  social: {
    youtube: 'https://www.youtube.com/@GroveConnect',
    twitter: 'https://twitter.com/groveconnect',
    instagram: 'https://instagram.com/groveconnect',
    linkedin: 'https://linkedin.com/company/groveconnect',
  },
} as const
