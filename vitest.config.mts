import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname),
      'server-only': path.resolve(__dirname, 'tests/server-only-stub.ts'),
    },
  },
  test: {
    environment: 'node',
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://grove:grove@localhost:5432/grove_connect_test',
      PAYSTACK_SECRET_KEY: 'sk_test_grove_unit',
      PLATFORM_FEE_BPS: '2000',
      PAYOUT_MINIMUM_AMOUNT: '100000',
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      CLOUDINARY_CLOUD_NAME: 'grove-test',
      CLOUDINARY_API_KEY: '1234',
      CLOUDINARY_API_SECRET: 'abcd',
    },
  },
})
