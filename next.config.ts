import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; dev mode additionally needs eval for fast refresh.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: https://res.cloudinary.com https://*.supabase.co",
  "connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com https://*.supabase.co",
  'frame-src https://docs.google.com https://res.cloudinary.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
        ],
      },
    ]
  },
  async redirects() {
    // Keep links from the previous version of the site working.
    return [
      { source: '/auth', destination: '/login', permanent: true },
      { source: '/auth/callback', destination: '/login', permanent: true },
      { source: '/admin/auth', destination: '/teach', permanent: true },
      { source: '/admin/dashboard', destination: '/studio', permanent: true },
      { source: '/admin/create-course', destination: '/studio/courses/new', permanent: true },
      { source: '/courses/:id/learn', destination: '/learn/:id', permanent: true },
      { source: '/checkout', destination: '/cart', permanent: true },
      { source: '/pricing', destination: '/teach', permanent: true },
      { source: '/blog', destination: '/', permanent: false },
      { source: '/tools', destination: '/courses', permanent: false },
      // Company pages were removed so the site focuses on courses.
      { source: '/about', destination: '/courses', permanent: true },
      { source: '/community', destination: '/courses', permanent: true },
      { source: '/mentorship', destination: '/courses', permanent: true },
      { source: '/careers', destination: '/teach', permanent: true },
    ]
  },
}

export default nextConfig
