import { LabayakLogo } from "@/components/atoms/LabayakLogo/LabayakLogo"
import { getSiteConfig } from "@/lib/data/marketplace"
import { MainNav } from "@/components/molecules/MainNav/MainNav"
import { OtherSiteLink, SiteBadge } from "@/components/molecules/SiteBadge/SiteBadge"
import { Suspense } from "react"
import { IS_AGENTS_SITE } from "@/lib/site"

import { CartButton } from '@/components/cells/CartButton/CartButton';
import { CartIcon } from "@/icons"
import CountrySelector from "@/components/molecules/CountrySelector/CountrySelector"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listRegions } from "@/lib/data/regions"
import { HeaderAccount, HeaderAccountFallback } from "./HeaderAccount"
import { WalletBalance } from "@/components/molecules/WalletBalance/WalletBalance"
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher"
import { ThemeSwitcher } from "@/components/molecules/ThemeSwitcher/ThemeSwitcher"

export const Header = async () => {
  const [regions, siteConfig] = await Promise.all([listRegions(), getSiteConfig()])
  return (
    <header className="labayak-glass sticky top-0 z-40" data-testid="header">
      <div className="flex gap-2 py-2 lg:px-8 px-3 sm:px-4 md:px-5" data-testid="header-top">
        <div className="flex shrink-0 items-center">
          <LocalizedClientLink href={IS_AGENTS_SITE ? "/flights" : "/"} className="flex shrink-0 items-center gap-2 text-2xl font-bold" data-testid="header-logo-link">
            <LabayakLogo />
            <SiteBadge />
          </LocalizedClientLink>
        </div>
        {/* Fixed height (fits the wallet balance chip), so the header doesn't grow when it loads. */}
        <div className="flex min-h-[2.75rem] min-w-0 items-center justify-end gap-1.5 sm:gap-2 lg:gap-4 w-full py-1" data-testid="header-actions">
          {/* Labayak sells in one region; the picker only appears if more are added. */}
          {regions.length > 1 && <CountrySelector regions={regions} />}
          <OtherSiteLink />
          <LanguageSwitcher />
          <ThemeSwitcher />
          <Suspense fallback={null}>
            <WalletBalance />
          </Suspense>
          <Suspense fallback={<HeaderAccountFallback />}>
            <HeaderAccount />
          </Suspense>
          <Suspense
            fallback={
              <LocalizedClientLink href="/cart" aria-label="Go to cart" className="flex">
                <CartIcon size={20} />
              </LocalizedClientLink>
            }
          >
            <CartButton />
          </Suspense>
        </div>
      </div>
      <MainNav hotelsEnabled={siteConfig.hotels_enabled} />
    </header>
  )
}
