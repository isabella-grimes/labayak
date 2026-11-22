"use client"

import { Badge } from '@/components/atoms/Badge/Badge';
import { Divider } from '@/components/atoms/Divider/Divider';
import { LogoutButton } from '@/components/atoms/LogoutButton/LogoutButton';
import { NavigationItem } from '@/components/atoms/NavigationItem/NavigationItem';
import { Dropdown } from '@/components/molecules/Dropdown/Dropdown';
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ProfileIcon } from "@/icons"
import { HttpTypes } from "@medusajs/types"
import { useUnreads } from "@talkjs/react"
import { useState } from "react"
import { IS_AGENTS_SITE } from "@/lib/site"
import { useT } from "@/i18n/I18nProvider"

export const UserDropdown = ({
  isLoggedIn,
}: {
  isLoggedIn: boolean
}) => {
  const [open, setOpen] = useState(false)
  const t = useT()

  const unreads = useUnreads()

  return (
    <div
      className="relative"
      onMouseOver={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
    >
      <LocalizedClientLink
        href={isLoggedIn ? "/user" : "/login"}
        className="relative"
        aria-label="Go to user profile"
      >
        <ProfileIcon size={20} />
      </LocalizedClientLink>
      <Dropdown show={open}>
        {isLoggedIn ? (
          <div className="p-1">
            <div className="lg:w-[200px]">
              <h3 className="uppercase heading-xs border-b p-4">
                {t("account.yourAccount")}
              </h3>
            </div>
            <NavigationItem href="/user/orders">{t("account.orders")}</NavigationItem>
            <NavigationItem href="/user/wallet">{t("account.wallet")}</NavigationItem>
            {IS_AGENTS_SITE ? <NavigationItem href="/user/hotel-bookings">{t("account.hotelBookings")}</NavigationItem> : null}
            {/* <NavigationItem href="/user/messages" className="relative">
              Messages
              {Boolean(unreads?.length) && (
                <Badge className="absolute top-3 left-24 w-4 h-4 p-0">
                  {unreads?.length}
                </Badge>
              )}
            </NavigationItem>
            <NavigationItem href="/user/returns">Returns</NavigationItem> */}
            <NavigationItem href="/user/addresses">{t("account.addresses")}</NavigationItem>
            <Divider />
            <NavigationItem href="/user/settings">{t("account.settings")}</NavigationItem>
            <LogoutButton />
          </div>
        ) : (
          <div className="p-1">
            <NavigationItem href="/login">{t("account.login")}</NavigationItem>
            {!IS_AGENTS_SITE && <NavigationItem href="/register">{t("account.register")}</NavigationItem>}
          </div>
        )}
      </Dropdown>
    </div>
  )
}
