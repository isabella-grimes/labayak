import { lazy } from "react"
import { PuzzleSolid } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Plugins",
  icon: PuzzleSolid,
  rank: 7,
}

/** Add-ons (payments, WhatsApp & SMS, analytics & chat, accounting) and the core travel, payment and email settings. */
export default function PluginsPage() {
  return (
    <PageTabs
      tabs={[
        { id: "plugins", label: "Plugins", Section: lazy(() => import("../../sections/plugin-catalog")) },
        { id: "core", label: "Travel, payments & email", Section: lazy(() => import("../../sections/integrations")) },
        { id: "server", label: "Server plugins (Medusa & Mercur)", Section: lazy(() => import("../../sections/server-plugins")) },
      ]}
    />
  )
}
