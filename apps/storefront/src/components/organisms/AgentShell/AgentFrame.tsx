"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import { LabayakLogo } from "@/components/atoms/LabayakLogo/LabayakLogo"
import { CartButton } from "@/components/cells/CartButton/CartButton"
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher"
import { ThemeSwitcher } from "@/components/molecules/ThemeSwitcher/ThemeSwitcher"
import { useI18n } from "@/i18n/I18nProvider"
import { signout } from "@/lib/data/customer"
import walletPhoto from "@/assets/wallet-card.webp"
import {
  IconBag,
  IconBell,
  IconCalendar,
  IconChart,
  IconChat,
  IconChevron,
  IconEye,
  IconEyeOff,
  IconGrid,
  IconHotel,
  IconLogout,
  IconPlane,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSidebar,
  IconWallet,
} from "./icons"

type Item = { key: string; href: string; icon?: React.ReactNode }

const SIDEBAR_COOKIE = "labayak_sidebar"
const HIDE_KEY = "labayak_hide_balance"

export function AgentFrame({
  collapsed: initialCollapsed,
  user,
  wallet,
  unread,
  hotelsEnabled,
  children,
}: {
  collapsed: boolean
  user: { name: string; short: string; initials: string } | null
  wallet: { balance: number; pending: number } | null
  unread: number
  hotelsEnabled: boolean
  children: React.ReactNode
}) {
  const { t, formatMoney } = useI18n()
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname() ?? ""
  const path = "/" + pathname.split("/").slice(2).join("/")
  const [collapsed, setCollapsed] = useState(initialCollapsed)
  const [open, setOpen] = useState(false) // phone drawer
  const [hidden, setHidden] = useState(false)
  const [q, setQ] = useState("")

  const bookings: Item[] = [
    { key: "ws.packages", href: "/agent/packages" },
    { key: "ws.customerBookings", href: "/agent/bookings" },
    { key: "ws.purchases", href: "/agent/purchases" },
    ...(hotelsEnabled ? [{ key: "ws.hotels", href: "/user/hotel-bookings" }] : []),
    { key: "ws.shopOrders", href: "/user/orders" },
  ]
  const top: Item[] = [
    { key: "ws.searchFlight", href: "/flights", icon: <IconPlane /> },
    ...(hotelsEnabled ? [{ key: "ws.searchHotel", href: "/hotels", icon: <IconHotel /> }] : []),
    { key: "ws.services", href: "/marketplace", icon: <IconGrid /> },
    { key: "ws.createPackage", href: "/agent/package", icon: <IconPlus /> },
  ]
  const after: Item[] = [
    { key: "ws.addDeposit", href: "/user/wallet", icon: <IconWallet /> },
    { key: "ws.messages", href: "/messages", icon: <IconChat /> },
    { key: "ws.report", href: "/agent/dashboard", icon: <IconChart /> },
  ]
  const isActive = (href: string) => path === href || path.startsWith(href + "/")
  const [groupOpen, setGroupOpen] = useState(true)
  const inBookings = bookings.some((b) => isActive(b.href))

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDE_KEY) === "1")
    } catch {
      /* storage blocked */
    }
  }, [])
  // Close the phone drawer after navigating.
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const toggleMenu = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const next = !collapsed
      setCollapsed(next)
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`
    } else {
      setOpen((o) => !o)
    }
  }
  const toggleHidden = () => {
    const next = !hidden
    setHidden(next)
    try {
      localStorage.setItem(HIDE_KEY, next ? "1" : "0")
    } catch {
      /* storage blocked */
    }
  }

  const link = (item: Item, sub = false) => (
    <LocalizedClientLink
      key={item.href}
      href={item.href}
      aria-current={isActive(item.href) ? "page" : undefined}
      title={collapsed ? t(item.key) : undefined}
      data-testid={`nav-${item.href.replace(/\//g, "-").slice(1)}`}
    >
      {sub ? null : item.icon}
      <span className="ag-label truncate">{t(item.key)}</span>
    </LocalizedClientLink>
  )

  const money = (n: number) => (hidden ? "••••••" : formatMoney(n))

  return (
    <div className="ag-shell" data-collapsed={collapsed} data-open={open}>
      <header className="ag-bar" data-testid="agent-bar">
        <div className="flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <LocalizedClientLink href="/flights" className="flex shrink-0 items-center gap-2" aria-label="Labayak">
            <LabayakLogo />
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-[13px] font-semibold text-white">{t("site.agentsBadge")}</span>
            </span>
          </LocalizedClientLink>
          <button
            type="button"
            className="ag-bar-btn ms-1 lg:ms-6"
            onClick={toggleMenu}
            aria-label={open || !collapsed ? t("ws.collapse") : t("ws.expand")}
            aria-expanded={open || !collapsed}
            aria-controls="agent-sidebar"
            data-testid="menu-toggle"
          >
            <IconSidebar />
          </button>
          <form
            role="search"
            className="relative hidden min-w-0 flex-1 md:block md:max-w-xl"
            onSubmit={(e) => {
              e.preventDefault()
              router.push(`/${locale}/agent/bookings${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`)
            }}
          >
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#8a8a8a]">
              <IconSearch size={16} />
            </span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("ws.searchPlaceholder")}
              aria-label={t("ws.searchLabel")}
              className="ag-search w-full ps-9 pe-3 text-[13px]"
              maxLength={80}
              data-testid="agent-search"
            />
          </form>
          <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher />
            <ThemeSwitcher className="ag-bar-btn !p-0" />
            <span className="ag-bar-btn hidden sm:inline-flex">
              <CartButton />
            </span>
            <LocalizedClientLink href="/messages" className="ag-bar-btn relative" aria-label={t("ws.notifications")} data-testid="bell">
              <IconBell />
              {unread > 0 ? (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#9be7a8] px-1 text-[10px] font-bold text-[#0c3b17]">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </LocalizedClientLink>
            {user ? (
              <LocalizedClientLink href="/user/settings" className="ag-bar-btn gap-2 !px-1.5 sm:!ps-3" aria-label={t("ws.account")} data-testid="user-chip">
                <span className="hidden max-w-[8rem] truncate text-[13px] font-semibold sm:inline">{user.short}</span>
                <span className="ag-initials flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[10px] font-bold">{user.initials || "•"}</span>
              </LocalizedClientLink>
            ) : null}
          </div>
        </div>
      </header>

      {open ? <div className="ag-scrim lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" /> : null}

      <aside id="agent-sidebar" className="ag-side" aria-label={t("ws.menu")} data-testid="agent-sidebar">
        <div className="flex h-full flex-col overflow-y-auto overscroll-contain px-3 py-4">
          <nav className="ag-nav flex flex-col gap-1">
            {top.map((i) => link(i))}
            <button
              type="button"
              onClick={() => (collapsed ? toggleMenu() : setGroupOpen((g) => !g))}
              aria-expanded={groupOpen}
              className={inBookings ? "font-semibold" : undefined}
              title={collapsed ? t("ws.myBookings") : undefined}
              data-testid="nav-bookings-group"
            >
              <IconCalendar />
              <span className="ag-label flex-1 truncate">{t("ws.myBookings")}</span>
              <span className={`ag-label transition-transform ${groupOpen ? "rotate-180" : ""}`}><IconChevron size={16} /></span>
            </button>
            {groupOpen ? <div className="ag-sub flex flex-col gap-0.5">{bookings.map((i) => link(i, true))}</div> : null}
            <div className="my-2 border-t" />
            {after.map((i) => link(i))}
          </nav>

          <div className="mt-auto pt-6">
            {wallet ? (
              <>
                <div className="ag-wallet ag-wallet-full p-4" data-testid="wallet-card">
                  <Image src={walletPhoto} alt="" sizes="240px" placeholder="empty" />
                  <IconBag size={18} />
                  <div className="mt-3 flex items-center gap-2 text-[12px] text-white/90">
                    {t("ws.totalBalance")}
                    <button type="button" onClick={toggleHidden} aria-label={hidden ? t("ws.showBalance") : t("ws.hideBalance")} className="rounded p-0.5 hover:bg-white/10">
                      {hidden ? <IconEye size={14} /> : <IconEyeOff size={14} />}
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[21px] font-medium leading-tight tabular-nums" dir="ltr" data-testid="wallet-balance">{money(wallet.balance)}</span>
                    <LocalizedClientLink
                      href="/user/wallet"
                      className="ag-plus flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      aria-label={t("ws.topUp")}
                    >
                      <IconPlus size={16} />
                    </LocalizedClientLink>
                  </div>
                  {wallet.pending > 0 ? <p className="mt-1 text-[11px] text-white/75">{t("ws.pendingTopups", { n: wallet.pending })}</p> : null}
                </div>
                <LocalizedClientLink href="/user/wallet" className="ag-wallet-full label-sm mt-2 inline-block px-1 text-primary underline underline-offset-4">
                  {t("ws.allTransactions")}
                </LocalizedClientLink>
                <LocalizedClientLink href="/user/wallet" className="ag-wallet ag-wallet-mini mx-auto h-11 w-11 items-center justify-center" aria-label={t("ws.totalBalance")} title={money(wallet.balance)}>
                  <IconWallet />
                </LocalizedClientLink>
              </>
            ) : null}
            <nav className="ag-nav mt-4 flex flex-col gap-1 border-t pt-3">
              {link({ key: "ws.settings", href: "/user/settings", icon: <IconSettings /> })}
              <button type="button" onClick={() => signout()} title={collapsed ? t("ws.logout") : undefined} data-testid="logout">
                <IconLogout />
                <span className="ag-label">{t("ws.logout")}</span>
              </button>
            </nav>
            <p className="ag-label mt-3 px-3 text-[11px] text-secondary">
              {t("ws.poweredBy")} <span className="font-semibold text-primary">GraceLink</span>
            </p>
          </div>
        </div>
      </aside>

      <div className="ag-main">{children}</div>
    </div>
  )
}
