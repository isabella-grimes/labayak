import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The agents site (B2B) builds from the same code into its own folder, so
  // both sites can run side by side (see the *:agents scripts).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  trailingSlash: false,
  reactStrictMode: true,
  // No "X-Powered-By: Next.js" banner; the security headers below are also
  // set by Caddy in production, and here for any other host.
  poweredByHeader: false,
  // The customer site sells hotels inside packages only: its hotel pages go
  // to the packages. (The agents site keeps live hotel search.)
  async redirects() {
    if (process.env.NEXT_PUBLIC_LABAYAK_MODE === 'b2b') return []
    return [
      { source: '/:locale/hotels', destination: '/:locale/packages', permanent: false },
      { source: '/:locale/hotels/:path*', destination: '/:locale/packages', permanent: false },
      { source: '/:locale/user/hotel-bookings', destination: '/:locale/user', permanent: false },
    ]
  },
  async headers() {
    return [
      {
        // The Kiswa tile behind every page: cached for a week, then refreshed
        // in the background, so a replaced tile reaches visitors within days.
        source: '/images/:file(kiswa-tile|kiswa-tile-m).:ext(avif|webp)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
        ],
      },
    ];
  },
  logging: {
    fetches: {
      fullUrl: true
    }
  },
  images: {
    // AVIF first (about 20-30% smaller than WebP at the same quality), WebP
    // for older browsers. Each photo is encoded once per width and cached.
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 70, 75, 80, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // The local Medusa backend serves uploads from localhost, which Next 16 blocks by default.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production',
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'medusa-public-images.s3.eu-west-1.amazonaws.com'
      },
      {
        protocol: 'https',
        hostname: 'mercur-connect.s3.eu-central-1.amazonaws.com'
      },
      {
        protocol: 'https',
        hostname: 'api.mercurjs.com'
      },
      {
        protocol: 'http',
        hostname: 'localhost'
      },
      {
        protocol: 'https',
        hostname: 'api-sandbox.mercurjs.com',
        pathname: '/static/**'
      },
      {
        protocol: 'https',
        hostname: 'i.imgur.com'
      },
      {
        protocol: 'https',
        hostname: 's3.eu-central-1.amazonaws.com'
      },
      {
        protocol: "https",
        hostname: "mercur-testing.up.railway.app",
      },
      {
        protocol: 'https',
        hostname: '**'
      }
    ]
  },
  // The build type-checks the storefront: a type error fails the build.
  typescript: {
    ignoreBuildErrors: false
  }
};

export default nextConfig;
