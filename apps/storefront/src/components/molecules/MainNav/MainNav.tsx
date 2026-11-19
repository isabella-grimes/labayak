"use client"

import { Suspense } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useT } from "@/i18n/I18nProvider"
import { IS_AGENTS_SITE } from "@/lib/site"

// Agents site: an OTA-style workspace. Customer site: packages first.
const LINKS = IS_AGENTS_SITE
  ? [
      { key: "ag.nav", href: "/agent/dashboard" },
      { key: "pk.nav.flights", href: "/flights" },
      { key: "mp.nav.hotels", href: "/hotels" },
      { key: "mp.nav.services", href: "/marketplace" },
      { key: "pk.nav.builder", href: "/agent/package" },
      { key: "pk.nav.myPackages", href: "/agent/packages" },
      { key: "msg.nav", href: "/messages" },
    ]
  : [
      { key: "mp.nav.home", href: "/" },
      { key: "pk.nav.umrah", href: "/packages?type=umrah" },
      { key: "pk.nav.hajj", href: "/packages?type=hajj" },
      { key: "mp.nav.hotels", href: "/hotels" },
      { key: "mp.nav.quote", href: "/request-quotation" },
      { key: "pk.nav.myBookings", href: "/packages/bookings" },
    ]

/** Main site navigation. Scrolls sideways on small screens. */
export function MainNav({ hotelsEnabled = true }: { hotelsEnabled?: boolean }) {
  // The Umrah / Hajj links depend on ?type=, which needs a Suspense boundary.
  return (
    <Suspense fallback={<Nav hotelsEnabled={hotelsEnabled} type={null} />}>
      <NavWithType hotelsEnabled={hotelsEnabled} />
    </Suspense>
  )
}

function NavWithType({ hotelsEnabled }: { hotelsEnabled: boolean }) {
  return <Nav hotelsEnabled={hotelsEnabled} type={useSearchParams()?.get("type") ?? null} />
}

function Nav({ hotelsEnabled, type }: { hotelsEnabled: boolean; type: string | null }) {
  const t = useT()
  const pathname = usePathname() ?? ""
  // Path without the locale prefix, e.g. /sa/marketplace -> /marketplace
  const path = "/" + pathname.split("/").slice(2).join("/")
  return (
    <nav
      className="flex gap-1 overflow-x-auto border-y px-4 py-2 md:px-5 lg:justify-center lg:px-8"
      aria-label="Main"
      data-testid="main-nav"
    >
      {LINKS.filter((l) => hotelsEnabled || l.href !== "/hotels").map(({ key, href }) => {
        const [base, query] = href.split("?")
        const active =
          href === "/"
            ? path === "/"
            : query
              ? path === base && query === `type=${type}`
              : (path + "/").startsWith(base + "/") || path === base
        return (
          <LocalizedClientLink
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`label-md whitespace-nowrap rounded-full px-4 py-2 ${
              active ? "bg-action-secondary font-semibold text-action" : "text-primary hover:bg-component-hover"
            }`}
          >
            {t(key)}
          </LocalizedClientLink>
        )
      })}
    </nav>
  )
}
