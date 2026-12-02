import { cookies } from "next/headers"
import { retrieveCustomer } from "@/lib/data/customer"
import { getWallet } from "@/lib/data/wallet"
import { getSiteConfig } from "@/lib/data/marketplace"
import { listConversations } from "@/lib/data/messages"
import { AgentFrame } from "./AgentFrame"

export const SIDEBAR_COOKIE = "labayak_sidebar"

/**
 * The agents site workspace: a black top bar (logo, menu toggle, booking
 * search, messages, account), a left sidebar with every agent tool and the
 * wallet balance, and the page on a plain light-grey canvas.
 */
export async function AgentShell({ children }: { children: React.ReactNode }) {
  const [customer, wallet, site, convs, jar] = await Promise.all([
    retrieveCustomer().catch(() => null),
    getWallet().catch(() => null),
    getSiteConfig(),
    listConversations().catch(() => null),
    cookies(),
  ])
  const meta = (customer?.metadata ?? {}) as Record<string, unknown>
  const approved = meta.account_type === "agency" && meta.agency_status === "approved"
  const name = (customer?.company_name || [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") || customer?.email || "").trim()
  const short = (customer?.first_name || customer?.company_name || name).split(/\s+/)[0] ?? ""
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
  const unread =
    convs && convs.ok ? convs.data.conversations.reduce((n, c) => n + (c.unread_count_customer ?? 0), 0) : 0

  return (
    <AgentFrame
      collapsed={jar.get(SIDEBAR_COOKIE)?.value === "collapsed"}
      user={customer ? { name, short, initials } : null}
      wallet={approved && wallet ? { balance: wallet.wallet.balance, pending: wallet.wallet.pending_topups } : null}
      unread={unread}
      hotelsEnabled={site.hotels_enabled}
    >
      {children}
    </AgentFrame>
  )
}
