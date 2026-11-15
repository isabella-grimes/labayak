"use client"

import { usePathname } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useT } from "@/i18n/I18nProvider"

const LINKS = [
  { key: "mp.nav.home", href: "/" },
  { key: "mp.nav.services", href: "/#services" },
  { key: "mp.nav.marketplace", href: "/marketplace" },
  { key: "mp.nav.hotels", href: "/hotels" },
  { key: "mp.nav.quote", href: "/request-quotation" },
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
        const active = href === "/" ? path === "/" : !href.includes("#") && path.startsWith(href)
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
