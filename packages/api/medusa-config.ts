import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
import fs from 'fs'
import path from 'path'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// In production the signing secrets must be real: with the development
// fallback ("supersecret") anyone could forge admin and agent sign-ins.
if (process.env.NODE_ENV === 'production') {
  const weak = ['JWT_SECRET', 'COOKIE_SECRET'].filter((k) => {
    const v = process.env[k] ?? ''
    return v.length < 32 || v === 'supersecret'
  })
  if (weak.length) {
    throw new Error(`Set strong values (32+ random characters) for ${weak.join(' and ')} before starting in production.`)
  }
}

// Resolves where a dashboard app lives:
// - in the source tree (development): ../../apps/<name>
// - in the production build artifact: hosts that deploy only `.medusa/server` (for example
//   Medusa Cloud) get the panels bundled into ./dashboards/<name> by
//   scripts/bundle-dashboards.mjs during `build`. The compiled config runs from the
//   artifact root, so __dirname points there.
const dashboardAppDir = (name: string) => {
  const bundled = path.join(__dirname, 'dashboards', name)
  return fs.existsSync(bundled) ? bundled : path.join(__dirname, `../../apps/${name}`)
}

// Official Medusa infrastructure modules ("Medusa plugins"), on when their
// env is set; Admin → Plugins → Server plugins shows which are active.
// - Redis (REDIS_URL, already needed by Messages): events, background
//   workflows, locks (the wallet's per-agency lock) and cache survive restarts
//   and work across several server processes. MEDUSA_REDIS_MODULES=false keeps
//   Medusa's in-memory defaults.
// - S3-compatible file storage (S3_BUCKET …): uploads go to object storage
//   instead of the server's disk. The bucket must honour per-object private
//   access (AWS S3 with ACLs enabled, DigitalOcean Spaces…), because provider
//   documents are stored as private files.
// - PostHog (POSTHOG_EVENTS_KEY): server-side business events (bookings,
//   payments, purchases, top-ups) through Medusa's Analytics module.
const REDIS_URL = process.env.REDIS_URL
const useRedis = Boolean(REDIS_URL) && process.env.MEDUSA_REDIS_MODULES !== 'false'
const redisModules = useRedis
  ? [
      { resolve: '@medusajs/medusa/cache-redis', options: { redisUrl: REDIS_URL } },
      { resolve: '@medusajs/medusa/event-bus-redis', options: { redisUrl: REDIS_URL } },
      { resolve: '@medusajs/medusa/workflow-engine-redis', options: { redis: { redisUrl: REDIS_URL } } },
      {
        resolve: '@medusajs/medusa/locking',
        options: { providers: [{ resolve: '@medusajs/medusa/locking-redis', id: 'locking-redis', is_default: true, options: { redisUrl: REDIS_URL } }] },
      },
    ]
  : []
const s3Files = Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY)
const posthogModules = process.env.POSTHOG_EVENTS_KEY
  ? [
      {
        resolve: '@medusajs/medusa/analytics',
        options: {
          providers: [
            {
              resolve: '@medusajs/analytics-posthog',
              id: 'posthog',
              options: { posthogEventsKey: process.env.POSTHOG_EVENTS_KEY, posthogHost: process.env.POSTHOG_HOST || 'https://eu.i.posthog.com' },
            },
          ],
        },
      },
    ]
  : []

// Payment methods. Which site may use which is decided per sales channel in
// src/lib/channels (agents site: wallet only; customer site: everything).
// - Wallet (prepaid balance topped up by bank transfer) and per-order bank
//   transfer are always on.
// - Stripe cards, Tabby and Tamara switch on only when their keys are set, so
//   local dev and CI run without merchant accounts.
const paymentProviders: { resolve: string; id: string; options: Record<string, unknown> }[] = [
  { resolve: './src/modules/wallet-payment', id: 'wallet', options: {} },
  { resolve: './src/modules/bank-transfer-payment', id: 'bank_transfer', options: {} },
]

if (process.env.STRIPE_API_KEY) {
  paymentProviders.push({
    resolve: '@medusajs/medusa/payment-stripe',
    id: 'stripe',
    options: {
      apiKey: process.env.STRIPE_API_KEY,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
      // Take the money when the card is authorised, like the wallet.
      capture: true,
    },
  })
}

if (process.env.TABBY_SECRET_KEY && process.env.TABBY_MERCHANT_CODE) {
  paymentProviders.push({
    resolve: './src/modules/tabby',
    id: 'tabby',
    options: {
      secret_key: process.env.TABBY_SECRET_KEY,
      merchant_code: process.env.TABBY_MERCHANT_CODE,
      api_url: process.env.TABBY_API_URL || 'https://api.tabby.sa',
    },
  })
}

if (process.env.TAMARA_API_TOKEN) {
  paymentProviders.push({
    resolve: './src/modules/tamara',
    id: 'tamara',
    options: {
      api_token: process.env.TAMARA_API_TOKEN,
      api_url: process.env.TAMARA_API_URL || 'https://api-sandbox.tamara.co',
    },
  })
}

module.exports = withMercur({
  projectConfig: {
    // Sessions in Redis (with the Redis modules): sign-ins survive restarts.
    ...(useRedis ? { redisUrl: REDIS_URL } : {}),
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    }
  },
  featureFlags: {
    // Departments are created by the Labayak admin (Admin → Departments),
    // so the vendor panel shows no public "Create an account" link.
    seller_registration: false
  },
  modules: [
    ...redisModules,
    ...posthogModules,
    {
      resolve: './src/modules/wallet',
    },
    {
      resolve: './src/modules/umrah-package',
    },
    {
      resolve: './src/modules/platform-setting',
    },
    {
      resolve: './src/modules/provider-notification',
    },
    // Mercur "messaging" block: buyer <-> provider chat with admin oversight.
    {
      resolve: './src/modules/messaging',
      options: { rateLimits: { messagesPerMinute: 20, conversationsPerHour: 5 } },
    },
    {
      resolve: './src/modules/messaging-filters',
    },
    {
      resolve: './src/modules/messaging-redis',
      options: { redisUrl: process.env.REDIS_URL },
    },
    {
      resolve: './src/modules/quote-request',
    },
    {
      resolve: './src/modules/order-transfer',
    },
    {
      resolve: './src/modules/hotel-booking',
    },
    {
      resolve: './src/modules/provider-catalog',
    },
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: paymentProviders,
      },
    },
    {
      resolve: '@mercurjs/core/modules/admin-ui',
      options: {
        appDir: dashboardAppDir('admin'),
        path: '/dashboard',
      }
    },
    {
      resolve: '@mercurjs/core/modules/vendor-ui',
      options: {
        appDir: dashboardAppDir('vendor'),
        // The Team panel (was /seller; Caddy redirects old links).
        path: '/team',
      }
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: s3Files
          ? [
              {
                resolve: '@medusajs/medusa/file-s3',
                id: 's3',
                options: {
                  file_url: process.env.S3_FILE_URL,
                  access_key_id: process.env.S3_ACCESS_KEY_ID,
                  secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
                  region: process.env.S3_REGION || 'me-south-1',
                  bucket: process.env.S3_BUCKET,
                  endpoint: process.env.S3_ENDPOINT,
                  prefix: process.env.S3_PREFIX || 'labayak/',
                },
              },
            ]
          : [
          {
            resolve: '@medusajs/medusa/file-local',
            id: 'local',
            options: {
              // The local provider bakes this into every uploaded file URL.
              // It must be the publicly reachable origin in production, or
              // images resolve to localhost and render broken.
              backend_url: process.env.FILE_BACKEND_URL || 'http://localhost:9000/static',
              // Keep uploads outside the build folder (each build empties it).
              // On the server: /var/lib/labayak/static, served at /static
              // through a link the installer creates.
              ...(process.env.FILE_UPLOAD_DIR ? { upload_dir: process.env.FILE_UPLOAD_DIR } : {}),
              // Private files (provider documents) are never served publicly;
              // only signed-in admin and provider routes read them.
              private_upload_dir: process.env.FILE_PRIVATE_DIR || path.join(process.cwd(), 'private'),
            },
          },
        ],
      },
    },
  ],
})
