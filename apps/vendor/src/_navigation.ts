import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/**
 * The Team panel (/team). Each account is a Labayak team (Hotels, Flights,
 * Visa…). Labayak's own pages (Team orders, Agents, My Services, Messages,
 * Notifications) come first; every built-in page (orders, products,
 * inventory, customers, promotions, price lists, payouts, reviews, settings)
 * is listed below them under "Store tools".
 */
const builtIn = ["orders", "products", "inventory", "customers", "promotions", "price-lists", "payouts", "reviews"] as const

export default defineNavigationConfig({
  groups: [{ id: "store-tools", label: "Store tools" }],
  items: builtIn.map((id) => ({ id, group: "store-tools" as const })),
})
