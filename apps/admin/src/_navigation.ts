import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/**
 * Labayak sells Umrah services and packages, not shop products, so Mercur's
 * catalogue pages are hidden. Stores are Labayak's Departments, customers and
 * customer groups are its Agents, and orders, payouts and commissions are
 * handled by the Sales & Orders page and agents' wallets, so those built-in
 * pages are hidden too: one sidebar entry per job keeps the panel light.
 */
export default defineNavigationConfig({
  items: [
    { id: "products", hidden: true },
    { id: "offers", hidden: true },
    { id: "collections", hidden: true },
    { id: "categories", hidden: true },
    { id: "inventory", hidden: true },
    { id: "reservations", hidden: true },
    { id: "price-lists", hidden: true },
    { id: "promotions", hidden: true },
    { id: "campaigns", hidden: true },
    { id: "reviews", hidden: true },
    { id: "products/inbox", hidden: true },
    { id: "orders", hidden: true },
    { id: "stores", hidden: true },
    { id: "customers", hidden: true },
    { id: "customer-groups", hidden: true },
    { id: "payouts", hidden: true },
    { id: "payout-accounts", hidden: true },
    { id: "settings/attributes", hidden: true },
    { id: "settings/commissions", hidden: true },
    { id: "settings/offer-conditions", hidden: true },
    { id: "settings/product-tags", hidden: true },
    { id: "settings/product-types", hidden: true },
    { id: "settings/locations", hidden: true },
    { id: "settings/return-reasons", hidden: true },
    { id: "settings/refund-reasons", hidden: true },
  ],
})
