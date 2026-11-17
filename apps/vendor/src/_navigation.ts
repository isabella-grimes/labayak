import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/**
 * Each vendor account is a Labayak department. It works on the orders the
 * admin assigns (Orders, our own page) and never sells shop products, so the
 * built-in catalogue, shop orders, customers and payouts pages are hidden.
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
    { id: "orders", hidden: true },
    { id: "customers", hidden: true },
    { id: "customer-groups", hidden: true },
    { id: "payouts", hidden: true },
    { id: "settings/locations", hidden: true },
    { id: "settings/product-tags", hidden: true },
    { id: "settings/product-types", hidden: true },
  ],
})
