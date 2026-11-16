import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/**
 * Labayak sells Umrah services and packages, not shop products, so the
 * built-in product catalogue pages are hidden from the sidebar.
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
  ],
})
