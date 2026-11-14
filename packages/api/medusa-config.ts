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

// Payment methods offered to agencies.
// - Wallet (prepaid balance topped up by bank transfer) is always on.
// - Tabby and Tamara switch on only when their keys are set, so local dev and
//   CI run without merchant accounts.
const paymentProviders: { resolve: string; id: string; options: Record<string, unknown> }[] = [
  { resolve: './src/modules/wallet-payment', id: 'wallet', options: {} },
]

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
    seller_registration: true
  },
  modules: [
    {
      resolve: './src/modules/wallet',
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
            },
          },
        ],
      },
    },
  ],
})
