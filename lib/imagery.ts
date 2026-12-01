/**
 * Curated editorial photography (Unsplash licence: free to use, no attribution required).
 * These illustrate the site's story only — they are never presented as real Grove learners,
 * reviews or instructors.
 */
import type { CATEGORIES } from '@/lib/course-meta'

const PHOTOS = {
  studyGroup: '1522202176988-66273c2fd55f',
  codingTogether: '1531482615713-2afd69097998',
  libraryLaptops: '1523240795612-9a054b0db644',
  laptopLesson: '1516321318423-f06f85e504b3',
  codeDesk: '1498050108023-c5249f4df085',
  swatches: '1561070791-2526d30994b5',
  designTools: '1626785774573-4b799315345d',
  photographer: '1492691527719-9d1e07e534b4',
  camera: '1516035069371-29a1b244cc32',
  musicRoom: '1511379938547-c1f69419868d',
  musicStudio: '1598488035139-bdbb2231ce04',
  analytics: '1460925895917-afdab827c52f',
  officeMeeting: '1557804506-669a67965ba0',
  editTimeline: '1574717024653-61fd2cf4d44d',
  notes: '1434030216411-0b793f4b4173',
  tabletsFriends: '1543269865-cbf427effbad',
  portraitWoman: '1531123897727-8f129e1688ce',
  portraitMan: '1506277886164-e25aa3f4ef7f',
  portraitSmile: '1522529599102-193c0d76b5b6',
  highFive: '1600880292203-757bb62b4baf',
  laptopCode: '1517694712202-14dd9538aa97',
  stickyNotes: '1552664730-d307ca884978',
  workshop: '1515187029135-18ee286d815b',
  groupLaptop: '1531545514256-b1400bc00f31',
} as const

export type PhotoKey = keyof typeof PHOTOS

/** Unsplash CDN URL, cropped server-side; next/image then serves it in modern formats. */
export function photo(key: PhotoKey, width = 1200, height?: number) {
  return `https://images.unsplash.com/photo-${PHOTOS[key]}?auto=format&fit=crop&w=${width}${height ? `&h=${height}` : ''}&q=70`
}

export const CATEGORY_PHOTO: Record<(typeof CATEGORIES)[number], PhotoKey> = {
  Development: 'codingTogether',
  Design: 'swatches',
  'Video & Film': 'editTimeline',
  'Content Creation': 'tabletsFriends',
  'Music & Audio': 'musicStudio',
  Photography: 'photographer',
  Marketing: 'analytics',
  Business: 'highFive',
  'Personal Development': 'notes',
  'Teaching & Academics': 'workshop',
}

export function categoryPhoto(category: string | null | undefined, width = 800) {
  const key = (category && CATEGORY_PHOTO[category as keyof typeof CATEGORY_PHOTO]) || 'laptopLesson'
  return photo(key, width)
}

/** A strip of photos for decorative marquees and mosaics. */
export const MOSAIC: PhotoKey[] = ['codingTogether', 'swatches', 'portraitWoman', 'editTimeline', 'musicStudio', 'studyGroup', 'portraitSmile', 'photographer', 'analytics', 'designTools', 'portraitMan', 'highFive', 'laptopCode', 'camera']
