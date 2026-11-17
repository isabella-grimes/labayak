"use client"

import { usePathname } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useT } from "@/i18n/I18nProvider"
import { IS_AGENTS_SITE } from "@/lib/site"

// Agents site: an OTA-style workspace. Customer site: packages first.
const LINKS = IS_AGENTS_SITE
  ? [
      { key: "pk.nav.flights", href: "/flights" },
      { key: "mp.nav.hotels", href: "/hotels" },
      { key: "mp.nav.services", href: "/marketplace" },
      { key: "pk.nav.builder", href: "/agent/package" },
      { key: "pk.nav.myPackages", href: "/agent/packages" },
      { key: "pk.nav.bookings", href: "/agent/bookings" },
      { key: "msg.nav", href: "/messages" },
    ]
  : [
      { key: "mp.nav.home", href: "/" },
      { key: "pk.nav.packages", href: "/packages" },
      { key: "mp.nav.hotels", href: "/hotels" },
      { key: "mp.nav.quote", href: "/request-quotation" },
      { key: "pk.nav.myBookings", href: "/packages/bookings" },
      { key: "mp.nav.vendor", href: "/become-vendor" },
    ]

/** Main site navigation. Scrolls sideways on small screens. */
export function MainNav({ hotelsEnabled = true }: { hotelsEnabled?: boolean }) {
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
        const active = href === "/" ? path === "/" : href === "/packages" ? path.startsWith("/packages") && !path.startsWith("/packages/bookings") : (path + "/").startsWith(href + "/") || path === href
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
