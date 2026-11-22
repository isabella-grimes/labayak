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
            Arabic page never flashes left-to-right (no layout shift). The
            theme is dark (to match the Kiswa) unless the visitor chose day. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|; )labayak_lang=(ar|en)/);var l=m?m[1]:${JSON.stringify(process.env.NEXT_PUBLIC_DEFAULT_LANG === 'ar' ? 'ar' : 'en')};var d=document.documentElement;d.lang=l==='ar'?'ar-SA':'en-SA';d.dir=l==='ar'?'rtl':'ltr';var t=document.cookie.match(/(?:^|; )labayak_theme=(light|dark)/);d.dataset.theme=t?t[1]:'dark';}catch(e){}})();`
          }}
        />
      </head>
      <body className="relative text-secondary antialiased">
        <Providers cartPromise={cartPromise}>{children}</Providers>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
