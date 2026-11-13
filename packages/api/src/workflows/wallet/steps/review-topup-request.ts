import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { WALLET_MODULE, WalletModuleService } from "../../../modules/wallet"

export type ReviewTopupInput = {
  id: string
  status: "approved" | "rejected"
  reviewed_by: string
  admin_note?: string | null
  transaction_id?: string | null
}

/** Ensures the request is still pending, so it can't be approved twice. */
export const getPendingTopupStep = createStep(
  "get-pending-topup",
  async ({ id }: { id: string }, { container }) => {
    const walletService: WalletModuleService = container.resolve(WALLET_MODULE)
    const request = await walletService.retrieveTopupRequest(id)
    if (request.status !== "pending") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Top-up request ${id} is already ${request.status}`
      )
    }
    return new StepResponse(request)
  }
)

export const markTopupReviewedStep = createStep(
  "mark-topup-reviewed",
  async (input: ReviewTopupInput, { container }) => {
    const walletService: WalletModuleService = container.resolve(WALLET_MODULE)
    const updated = await walletService.updateTopupRequests({
      id: input.id,
      status: input.status,
      reviewed_by: input.reviewed_by,
      reviewed_at: new Date(),
      admin_note: input.admin_note ?? null,
      transaction_id: input.transaction_id ?? null,
    })
    return new StepResponse(updated, input.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const walletService: WalletModuleService = container.resolve(WALLET_MODULE)
    await walletService.updateTopupRequests({
      id,
      status: "pending",
      reviewed_by: null,
      reviewed_at: null,
      transaction_id: null,
    })
  }
)
