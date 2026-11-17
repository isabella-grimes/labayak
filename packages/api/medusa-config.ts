import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
import fs from 'fs'
import path from 'path'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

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
        path: '/seller',
      }
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: [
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
