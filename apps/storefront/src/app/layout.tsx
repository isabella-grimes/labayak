import type { Metadata } from 'next';

import './globals.css';

import { Toaster } from '@medusajs/ui';

import { retrieveCart } from '@/lib/data/cart';

import { Providers } from './providers';

export const metadata: Metadata = {
  title: {
    template: `%s | ${
      process.env.NEXT_PUBLIC_SITE_NAME || (process.env.NEXT_PUBLIC_LABAYAK_MODE === 'b2b' ? 'Labayak Agents' : 'Labayak — Umrah Packages')
    }`,
    default: process.env.NEXT_PUBLIC_SITE_NAME || (process.env.NEXT_PUBLIC_LABAYAK_MODE === 'b2b' ? 'Labayak Agents' : 'Labayak — Umrah Packages')
  },
  description:
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION || (process.env.NEXT_PUBLIC_LABAYAK_MODE === 'b2b' ? 'Trade portal for Umrah agencies — Powered by GraceLink' : 'Umrah packages for pilgrims and families — Powered by GraceLink'),
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000')
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cartPromise = retrieveCart();

  return (
    <html
      lang="en"
      dir="ltr"
      className=""
      suppressHydrationWarning
    >
      <head>
        {/* Set language + direction from the cookie before first paint, so an
            Arabic page never flashes left-to-right (no layout shift). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|; )labayak_lang=(ar|en)/);var l=m?m[1]:${JSON.stringify(process.env.NEXT_PUBLIC_DEFAULT_LANG === 'ar' ? 'ar' : 'en')};var d=document.documentElement;d.lang=l==='ar'?'ar-SA':'en-SA';d.dir=l==='ar'?'rtl':'ltr';var t=document.cookie.match(/(?:^|; )labayak_theme=(light|dark)/);d.dataset.theme=t?t[1]:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}catch(e){}})();`
          }}
        />
        <link
          rel="preconnect"
          href="https://i.imgur.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://i.imgur.com"
        />
        {/* Image origins for faster LCP */}
        <link
          rel="preconnect"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://api.mercurjs.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://api.mercurjs.com"
        />
      </head>
      <body className="labayak-sky relative text-secondary antialiased">
        <Providers cartPromise={cartPromise}>{children}</Providers>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
