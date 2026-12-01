import { sql } from 'drizzle-orm'
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  smallint,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
  check,
  char,
} from 'drizzle-orm/pg-core'
import type { Curriculum } from '@/lib/validation/curriculum'

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const userRole = pgEnum('user_role', ['student', 'tutor', 'admin'])
export const kycStatus = pgEnum('kyc_status', ['none', 'pending', 'verified', 'rejected'])
export const courseStatus = pgEnum('course_status', ['draft', 'in_review', 'published', 'rejected', 'archived'])
export const courseLevel = pgEnum('course_level', ['beginner', 'intermediate', 'advanced', 'all'])
export const orderStatus = pgEnum('order_status', ['pending', 'paid', 'failed', 'refunded'])
export const enrollmentSource = pgEnum('enrollment_source', ['purchase', 'free', 'admin', 'legacy', 'gift', 'subscription'])
export const orderKind = pgEnum('order_kind', ['courses', 'subscription'])
export const subscriptionPlan = pgEnum('subscription_plan', ['monthly', 'annual', 'team'])
export const payoutMethod = pgEnum('payout_method', ['bank', 'paypal', 'crypto'])
export const payoutStatus = pgEnum('payout_status', ['pending', 'processing', 'paid', 'failed', 'cancelled'])
export const notificationType = pgEnum('notification_type', ['info', 'success', 'warning'])
export const authTokenPurpose = pgEnum('auth_token_purpose', ['password_reset', 'two_factor_login', 'two_factor_enable'])
export const waitlistName = pgEnum('waitlist_name', ['mentorship', 'community'])

// ---------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------

export type UserPreferences = {
  autoplay?: boolean
  playbackSpeed?: number
  emailCourseUpdates?: boolean
  emailProductNews?: boolean
}

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    /** scrypt hash (current) or bcrypt hash (migrated from Supabase, upgraded on next login). */
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull().default(''),
    headline: text('headline'),
    bio: text('bio'),
    avatarUrl: text('avatar_url'),
    role: userRole('role').notNull().default('student'),
    primaryInterest: text('primary_interest'),
    nationality: text('nationality'),
    phone: text('phone'),
    socialTwitter: text('social_twitter'),
    socialLinkedin: text('social_linkedin'),
    socialInstagram: text('social_instagram'),
    socialYoutube: text('social_youtube'),
    website: text('website'),
    preferences: jsonb('preferences').$type<UserPreferences>().notNull().default({}),
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    kycStatus: kycStatus('kyc_status').notNull().default('none'),
    /** Public code for affiliate links (?ref=CODE). Created on first visit to the affiliate page. */
    referralCode: text('referral_code'),
    ...timestamps,
  },
  (t) => [uniqueIndex('users_email_key').on(sql`lower(${t.email})`), index('users_role_idx').on(t.role), uniqueIndex('users_referral_code_key').on(t.referralCode)],
)

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the opaque session token. The raw token only ever lives in the cookie. */
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
)

export const oauthAccounts = pgTable(
  'oauth_accounts',
  {
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] }), index('oauth_user_idx').on(t.userId)],
)

/** Short-lived secrets: password reset links and email one-time codes. Only hashes are stored. */
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: authTokenPurpose('purpose').notNull(),
    secretHash: text('secret_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('auth_tokens_user_purpose_idx').on(t.userId, t.purpose)],
)

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
)

// ---------------------------------------------------------------------------
// Academy
// ---------------------------------------------------------------------------

export const courses = pgTable(
  'courses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    instructorId: uuid('instructor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull().default(''),
    subtitle: text('subtitle'),
    description: text('description'),
    language: text('language').notNull().default('English'),
    category: text('category'),
    primaryTopic: text('primary_topic'),
    level: courseLevel('level').notNull().default('all'),
    thumbnailUrl: text('thumbnail_url'),
    promoVideoUrl: text('promo_video_url'),
    /** Minor currency units (kobo for NGN). Always read from here when charging — never from the client. */
    priceAmount: integer('price_amount').notNull().default(0),
    currency: char('currency', { length: 3 }).notNull().default('NGN'),
    objectives: jsonb('objectives').$type<string[]>().notNull().default([]),
    prerequisites: jsonb('prerequisites').$type<string[]>().notNull().default([]),
    curriculum: jsonb('curriculum').$type<Curriculum>().notNull().default([]),
    welcomeMessage: text('welcome_message'),
    congratsMessage: text('congrats_message'),
    status: courseStatus('status').notNull().default('draft'),
    /** Instructor opted in to Grove Plus: subscribers can take it, and it earns from the subscription pool. */
    inSubscription: boolean('in_subscription').notNull().default(false),
    qualityScore: integer('quality_score'),
    reviewFlags: jsonb('review_flags').$type<string[]>().notNull().default([]),
    rejectionReason: text('rejection_reason'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('courses_slug_key').on(t.slug),
    index('courses_status_idx').on(t.status),
    index('courses_instructor_idx').on(t.instructorId),
    index('courses_category_idx').on(t.category),
    index('courses_title_trgm_idx').using('gin', sql`${t.title} gin_trgm_ops`),
    check('courses_price_nonnegative', sql`${t.priceAmount} >= 0`),
  ],
)

export const enrollments = pgTable(
  'enrollments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    source: enrollmentSource('source').notNull(),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    /** Last "keep going" reminder email, so learners are nudged at most once a fortnight. */
    nudgedAt: timestamp('nudged_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('enrollments_user_course_key').on(t.userId, t.courseId),
    index('enrollments_course_idx').on(t.courseId),
    index('enrollments_order_idx').on(t.orderId),
  ],
)

export const lectureProgress = pgTable(
  'lecture_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lectureId: text('lecture_id').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId, t.lectureId] }), index('progress_user_date_idx').on(t.userId, t.completedAt)],
)

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    rating: smallint('rating').notNull(),
    comment: text('comment').notNull().default(''),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('reviews_user_course_key').on(t.userId, t.courseId),
    index('reviews_course_idx').on(t.courseId),
    check('reviews_rating_range', sql`${t.rating} between 1 and 5`),
  ],
)

export const certificates = pgTable(
  'certificates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Public, unguessable verification code printed on the certificate. */
    code: text('code').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('certificates_code_key').on(t.code), uniqueIndex('certificates_user_course_key').on(t.userId, t.courseId)],
)

// ---------------------------------------------------------------------------
// Commerce
// ---------------------------------------------------------------------------

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** Opaque payment reference sent to Paystack. */
    reference: text('reference').notNull(),
    status: orderStatus('status').notNull().default('pending'),
    currency: char('currency', { length: 3 }).notNull(),
    totalAmount: integer('total_amount').notNull(),
    platformFeeAmount: integer('platform_fee_amount').notNull(),
    instructorAmount: integer('instructor_amount').notNull(),
    feeBps: integer('fee_bps').notNull(),
    provider: text('provider').notNull().default('paystack'),
    providerTransactionId: text('provider_transaction_id'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    failureReason: text('failure_reason'),
    kind: orderKind('kind').notNull().default('courses'),
    /** Subscription orders: which plan, how many seats, and (for teams) which organisation. */
    subscriptionPlan: subscriptionPlan('subscription_plan'),
    seats: integer('seats'),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'set null' }),
    /** Gift orders: the courses go to this person instead of the buyer. */
    giftRecipientEmail: text('gift_recipient_email'),
    giftRecipientName: text('gift_recipient_name'),
    giftMessage: text('gift_message'),
    /** Whoever's affiliate link brought the buyer here (never the buyer themself). */
    affiliateId: uuid('affiliate_id').references(() => users.id, { onDelete: 'set null' }),
    /** Abandoned-checkout reminder, sent at most once per order. */
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('orders_reference_key').on(t.reference),
    index('orders_user_idx').on(t.userId),
    index('orders_status_idx').on(t.status),
    check('orders_amounts_consistent', sql`${t.platformFeeAmount} + ${t.instructorAmount} = ${t.totalAmount}`),
  ],
)

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'restrict' }),
    instructorId: uuid('instructor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** Snapshot of the course title at purchase time, for receipts. */
    title: text('title').notNull(),
    unitAmount: integer('unit_amount').notNull(),
    platformFeeAmount: integer('platform_fee_amount').notNull(),
    instructorAmount: integer('instructor_amount').notNull(),
    /** Course price before any coupon, for receipts and reporting. */
    listAmount: integer('list_amount'),
    couponId: uuid('coupon_id').references(() => coupons.id, { onDelete: 'set null' }),
  },
  (t) => [
    uniqueIndex('order_items_order_course_key').on(t.orderId, t.courseId),
    index('order_items_instructor_idx').on(t.instructorId),
    check('order_items_amounts_consistent', sql`${t.platformFeeAmount} + ${t.instructorAmount} = ${t.unitAmount}`),
  ],
)

/** Every webhook delivery we accept, deduplicated on (provider, event_key). */
export const paymentEvents = pgTable(
  'payment_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    provider: text('provider').notNull(),
    eventKey: text('event_key').notNull(),
    eventType: text('event_type').notNull(),
    reference: text('reference'),
    payload: jsonb('payload').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('payment_events_dedupe_key').on(t.provider, t.eventKey)],
)

export type PayoutDetails = {
  bankName?: string
  bankCode?: string
  accountNumber?: string
  accountName?: string
  paypalEmail?: string
  walletAddress?: string
  walletNetwork?: string
}

export const payoutAccounts = pgTable('payout_accounts', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  method: payoutMethod('method').notNull(),
  details: jsonb('details').$type<PayoutDetails>().notNull(),
  ...timestamps,
})

export const payoutRequests = pgTable(
  'payout_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    amount: integer('amount').notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    method: payoutMethod('method').notNull(),
    details: jsonb('details').$type<PayoutDetails>().notNull(),
    status: payoutStatus('status').notNull().default('pending'),
    note: text('note'),
    processedBy: uuid('processed_by').references(() => users.id, { onDelete: 'set null' }),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('payout_requests_user_idx').on(t.userId),
    index('payout_requests_status_idx').on(t.status),
    check('payout_requests_amount_positive', sql`${t.amount} > 0`),
  ],
)

export const kycSubmissions = pgTable(
  'kyc_submissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    legalName: text('legal_name').notNull(),
    idType: text('id_type').notNull(),
    idNumber: text('id_number').notNull(),
    status: kycStatus('status').notNull().default('pending'),
    reviewNote: text('review_note'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('kyc_user_idx').on(t.userId), index('kyc_status_idx').on(t.status)],
)

// ---------------------------------------------------------------------------
// Marketplace: wishlist, coupons, gifts, affiliates
// ---------------------------------------------------------------------------

export const wishlistItems = pgTable(
  'wishlist_items',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] }), index('wishlist_course_idx').on(t.courseId)],
)

/** Percentage-off codes. A null course means a site-wide sale (admins only). */
export const coupons = pgTable(
  'coupons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    percentOff: integer('percent_off').notNull(),
    maxRedemptions: integer('max_redemptions'),
    redemptionCount: integer('redemption_count').notNull().default(0),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    active: boolean('active').notNull().default(true),
    /** Site-wide sales only: applies at checkout without the buyer typing the code. */
    autoApply: boolean('auto_apply').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('coupons_code_key').on(sql`upper(${t.code})`),
    index('coupons_course_idx').on(t.courseId),
    check('coupons_percent_range', sql`${t.percentOff} between 1 and 100`),
  ],
)

/** One row per gifted course. The recipient redeems the code to enrol. */
export const gifts = pgTable(
  'gifts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientEmail: text('recipient_email').notNull(),
    recipientName: text('recipient_name'),
    message: text('message'),
    redeemedBy: uuid('redeemed_by').references(() => users.id, { onDelete: 'set null' }),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('gifts_code_key').on(t.code), uniqueIndex('gifts_order_course_key').on(t.orderId, t.courseId)],
)

/** Commission earned by an affiliate on a paid order. Paid from the platform's share, never the instructor's. */
export const affiliateCommissions = pgTable(
  'affiliate_commissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    affiliateId: uuid('affiliate_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('affiliate_commissions_order_key').on(t.orderId), index('affiliate_commissions_affiliate_idx').on(t.affiliateId), check('affiliate_commissions_positive', sql`${t.amount} > 0`)],
)

// ---------------------------------------------------------------------------
// Subscriptions & teams
// ---------------------------------------------------------------------------

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [index('organizations_owner_idx').on(t.ownerId)],
)

/** Invited by email; `userId` is filled in when the person accepts. */
export const organizationMembers = pgTable(
  'organization_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'member'] }).notNull().default('member'),
    invitedAt: timestamp('invited_at', { withTimezone: true }).notNull().defaultNow(),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('organization_members_email_key').on(t.organizationId, sql`lower(${t.email})`), index('organization_members_user_idx').on(t.userId)],
)

/** Grove Plus access. Personal plans belong to a user; team plans to an organisation. */
export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
    plan: subscriptionPlan('plan').notNull(),
    seats: integer('seats').notNull().default(1),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('subscriptions_user_key').on(t.userId),
    uniqueIndex('subscriptions_org_key').on(t.organizationId),
    check('subscriptions_owner', sql`(${t.userId} is null) <> (${t.organizationId} is null)`),
  ],
)

/** Monthly share of the subscription pool credited to an instructor, by learner engagement. */
export const subscriptionEarnings = pgTable(
  'subscription_earnings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    month: text('month').notNull(),
    instructorId: uuid('instructor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    amount: integer('amount').notNull(),
    lessonsCompleted: integer('lessons_completed').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('subscription_earnings_month_instructor_key').on(t.month, t.instructorId)],
)

// ---------------------------------------------------------------------------
// Course community: Q&A, announcements, assignments
// ---------------------------------------------------------------------------

export const courseQuestions = pgTable(
  'course_questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lectureId: text('lecture_id'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull().default(''),
    ...timestamps,
  },
  (t) => [index('course_questions_course_idx').on(t.courseId, t.createdAt)],
)

export const courseAnswers = pgTable(
  'course_answers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    questionId: uuid('question_id')
      .notNull()
      .references(() => courseQuestions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('course_answers_question_idx').on(t.questionId)],
)

export const courseAnnouncements = pgTable(
  'course_announcements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('course_announcements_course_idx').on(t.courseId, t.createdAt)],
)

export const assignmentSubmissions = pgTable(
  'assignment_submissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lectureId: text('lecture_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    link: text('link'),
    feedback: text('feedback'),
    feedbackBy: uuid('feedback_by').references(() => users.id, { onDelete: 'set null' }),
    feedbackAt: timestamp('feedback_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('assignment_submissions_user_lecture_key').on(t.userId, t.courseId, t.lectureId), index('assignment_submissions_course_idx').on(t.courseId)],
)

// ---------------------------------------------------------------------------
// Communication & operations
// ---------------------------------------------------------------------------

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: notificationType('type').notNull().default('info'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    link: text('link'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)],
)

export const contactMessages = pgTable('contact_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  topic: text('topic').notNull(),
  message: text('message').notNull(),
  handledAt: timestamp('handled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const waitlistEntries = pgTable(
  'waitlist_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    list: waitlistName('list').notNull(),
    email: text('email').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('waitlist_list_email_key').on(t.list, sql`lower(${t.email})`)],
)

/** Append-only record of privileged actions (course decisions, role changes, payouts, KYC). */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('audit_target_idx').on(t.targetType, t.targetId)],
)

export type User = typeof users.$inferSelect
export type Course = typeof courses.$inferSelect
export type Order = typeof orders.$inferSelect
export type Coupon = typeof coupons.$inferSelect
export type SubscriptionPlan = (typeof subscriptionPlan.enumValues)[number]
export type Role = (typeof userRole.enumValues)[number]
export type CourseStatus = (typeof courseStatus.enumValues)[number]
export type CourseLevel = (typeof courseLevel.enumValues)[number]
