"use client"

import { IS_AGENTS_SITE } from "@/lib/site"
import { Badge } from '@/components/atoms/Badge/Badge';
import { Card } from '@/components/atoms/Card/Card';
import { Divider } from '@/components/atoms/Divider/Divider';
import { LogoutButton } from '@/components/atoms/LogoutButton/LogoutButton';
import { NavigationItem } from '@/components/atoms/NavigationItem/NavigationItem';
import { useUnreads } from "@talkjs/react"
import { usePathname } from "next/navigation"
import { useT } from "@/i18n/I18nProvider"

const navigationItems = [
  {
    label: "account.orders",
    href: "/user/orders",
  },
  {
    label: "account.wallet",
    href: "/user/wallet",
  },
  // Hotel bookings are made on the agents site only.
  ...(IS_AGENTS_SITE ? [{ label: "account.hotelBookings", href: "/user/hotel-bookings" }] : []),
  // {
  //   label: "Messages",
  //   href: "/user/messages",
  // },
  // {
  //   label: "Returns",
  //   href: "/user/returns",
  // },
  {
    label: "account.addresses",
    href: "/user/addresses",
  },
]

export const UserNavigation = () => {
  const unreads = useUnreads()
  const path = usePathname()
  const t = useT()
  // usePathname includes the /[locale] prefix, e.g. /sa/user/orders.
  const isActive = (href: string) => path === href || path.endsWith(href)

  return (
    <Card className="user-nav h-min">
      {navigationItems.map((item) => (
        <NavigationItem
          key={item.label}
          href={item.href}
          active={isActive(item.href)}
          className="relative"
        >
          {t(item.label)}
          {item.label === "Messages" && Boolean(unreads?.length) && (
            <Badge className="absolute top-3 left-24 w-4 h-4 p-0">
              {unreads?.length}
            </Badge>
          )}
        </NavigationItem>
      ))}
      <Divider className="my-2" />
      <NavigationItem
        href={"/user/settings"}
        active={isActive("/user/settings")}
      >
        {t("account.settings")}
      </NavigationItem>
      <LogoutButton className="w-full text-start" />
    </Card>
  )
}
