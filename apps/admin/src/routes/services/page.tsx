import { lazy } from "react"
import { Tag } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Services",
  icon: Tag,
  rank: 4,
}

/** The departments' items (listings) and the service types they are listed under. */
export default function ServicesPage() {
  return (
    <PageTabs
      tabs={[
        { id: "listings", label: "Department items", Section: lazy(() => import("../../sections/service-listings")) },
        { id: "types", label: "Service types", Section: lazy(() => import("../../sections/service-types")) },
      ]}
    />
  )
}
