import { jsonLd } from '@/lib/helpers/json-ld';
import { Suspense } from "react"
import {
  ClosingCta,
  FeaturedPackages,
  HajjBand,
  HowItWorks,
  MarketplaceHero,
  MarketplacePreview,
  ServicesGrid,
  StatsBar,
} from "@/components/sections/Marketplace/HomeSections"
import {
  AgenciesInvite,
  CrowdStrip,
  HolyMosques,
} from "@/components/sections/Marketplace/KiswaSections"

import type { Metadata } from "next"
import { getBaseUrl } from "@/lib/helpers/base-url"
import Script from "next/script"
import { listRegions } from "@/lib/data/regions"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
  toHreflang,
} from "@/lib/helpers/hreflang"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params

  const baseUrl = getBaseUrl()

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: "",
    locale,
    locales,
  })

  const title = "Home"
  const description =
    "Labayak connects Umrah agencies with trusted visa, hotel, catering and transport providers. Build group packages in one place. Powered by GraceLink."
  const ogImage = "/B2C_Storefront_Open_Graph.png"

  return {
    title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-video-preview": -1,
        "max-snippet": -1,
      },
    },
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title: `${title} | ${
        process.env.NEXT_PUBLIC_SITE_NAME ||
        "Labayak — Group Umrah Marketplace"
      }`,
      description,
      url: canonical,
      siteName:
        process.env.NEXT_PUBLIC_SITE_NAME ||
        "Labayak — Group Umrah Marketplace",
      type: "website",
      images: [
        {
          url: ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`,
          width: 1200,
          height: 630,
          alt:
            process.env.NEXT_PUBLIC_SITE_NAME ||
            "Labayak — Group Umrah Marketplace",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`],
    },
  }
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  const baseUrl = getBaseUrl()

  const siteName =
    process.env.NEXT_PUBLIC_SITE_NAME ||
    "Labayak — Group Umrah Marketplace"

  return (
    <main className="flex w-full flex-col gap-12 text-primary">
      <Script
        id="ld-org"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: siteName,
            url: `${baseUrl}/${locale}`,
            logo: `${baseUrl}/favicon.ico`,
          }),
        }}
      />
      <Script
        id="ld-website"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: siteName,
            url: `${baseUrl}/${locale}`,
            inLanguage: toHreflang(locale),
          }),
        }}
      />

      <Suspense fallback={<div className="labayak-hero w-full h-[620px] lg:h-[760px]" />}>
        <MarketplaceHero />
      </Suspense>
      <Suspense fallback={null}>
        <FeaturedPackages />
        <HajjBand />
      </Suspense>
      <Suspense fallback={null}>
        <HolyMosques />
      </Suspense>
      <Suspense fallback={null}>
        <StatsBar />
      </Suspense>
      <Suspense fallback={null}>
        <ServicesGrid />
      </Suspense>
      <Suspense fallback={null}>
        <MarketplacePreview />
      </Suspense>
      <Suspense fallback={null}>
        <AgenciesInvite />
      </Suspense>
      <Suspense fallback={null}>
        <HowItWorks />
      </Suspense>
      <Suspense fallback={null}>
        <ClosingCta />
      </Suspense>
      <CrowdStrip />
    </main>
  )
}
