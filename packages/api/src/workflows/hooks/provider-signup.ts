import { createSellerAccountWorkflow } from "@mercurjs/core/workflows"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../modules/provider-catalog"

/**
 * Provider signup: the onboarding form sends the chosen service types as
 * additional_data.service_type_ids. Each becomes a "requested" application
 * the admin reviews together with the account.
 */
createSellerAccountWorkflow.hooks.sellerAccountCreated(
  async ({ seller, additional_data }, { container }) => {
    const raw = (additional_data as any)?.service_type_ids
    const ids = Array.isArray(raw)
      ? [...new Set(raw.filter((v: unknown): v is string => typeof v === "string" && v.startsWith("svt_")))]
      : []
    if (!ids.length || !seller?.id) {
      return
    }
    const svc: ProviderCatalogModuleService = container.resolve(PROVIDER_CATALOG_MODULE)
    const active = await svc.listServiceTypes({ id: ids, is_active: true })
    if (active.length) {
      await svc.createProviderServiceTypes(
        active.map((t) => ({ seller_id: seller.id, service_type_id: t.id, status: "requested" as const }))
      )
    }
  }
)
