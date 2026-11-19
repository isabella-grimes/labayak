import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { approvalState } from "./status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../modules/provider-catalog"

/** A provider may list services only once Labayak approved both the account and the service type. */
export async function assertProviderMayList(
  req: AuthenticatedMedusaRequest<any>,
  sellerId: string,
  serviceTypeId: string
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "status"], filters: { id: sellerId } })
  if ((data[0] as any)?.status !== "open") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Your provider account is waiting for Labayak approval. You can add services once it is approved."
    )
  }
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [link] = await svc.listProviderServiceTypes({ seller_id: sellerId, service_type_id: serviceTypeId })
  const state = approvalState(link)
  if (state === "frozen") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Labayak has frozen this service type for your account${link.frozen_reason ? `: ${link.frozen_reason}.` : "."} Contact Labayak to continue.`
    )
  }
  if (state === "expired") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Your approval for this service type has run out. Send your updated documents or licence under My Services to continue."
    )
  }
  if (state !== "approved") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This service type is not approved for your account yet."
    )
  }
}
