import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/**
 * Labayak's own pages come first. Every built-in admin page is shown: products, offers, inventory, orders,
 * customers, promotions, payouts, commissions and all settings, alongside
 * Labayak's own pages (Teams, Agents, Sales & Orders, Services…).
 *
 * Mercur's sellers list is relabelled "Team accounts": it is the same set of
 * teams as Labayak's Teams page, with Mercur's own account tools.
 */
const builtIn = ["orders", "products", "inventory", "customers", "promotions", "price-lists", "payouts"] as const

export default defineNavigationConfig({
  groups: [{ id: "marketplace", label: "Marketplace tools" }],
  items: [
    ...builtIn.map((id) => ({ id, group: "marketplace" as const })),
    { id: "stores", label: "Team accounts", group: "marketplace" as const },
  ],
})
