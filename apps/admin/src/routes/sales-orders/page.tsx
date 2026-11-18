import { lazy } from "react"
import { ReceiptPercent } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Sales & Orders",
  icon: ReceiptPercent,
  rank: 2,
}

/**
 * Everything that is sold, in one place: confirm payments, assign paid work to
 * departments and follow it, and monitor agents' purchases and customer sales.
 */
export default function SalesOrdersPage() {
  return (
    <PageTabs
      tabs={[
        { id: "assign", label: "Assign to departments", Section: lazy(() => import("../../sections/assign-orders")) },
        { id: "bookings", label: "Customer bookings", Section: lazy(() => import("../../sections/package-bookings")) },
        { id: "purchases", label: "Agent purchases", Section: lazy(() => import("../../sections/package-purchases")) },
        { id: "hotels", label: "Hotel bookings", Section: lazy(() => import("../../sections/hotel-bookings")) },
        { id: "transfers", label: "Shop bank transfers", Section: lazy(() => import("../../sections/order-transfers")) },
      ]}
    />
  )
}
