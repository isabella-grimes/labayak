import { completeCartWithSplitOrdersWorkflow } from "@mercurjs/core/workflows"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { applyWalletTransaction } from "../wallet/utils/apply-transaction"
import { WALLET_PROVIDER_ID } from "../../modules/wallet-payment/constants"

type CompensationData = {
  customer_id: string
  amount: string
  currency_code: string
  cart_id: string
} | null

/**
 * "Pay from wallet" debit.
 *
 * Runs inside Mercur's cart-completion workflow, before any order exists. If
 * the balance is too low the checkout fails with a clear error. If anything
 * after this point fails (stock, shipping, order creation), Medusa runs the
 * compensation below and the money goes straight back to the wallet, so an
 * agency can never be charged without getting an order.
 */
completeCartWithSplitOrdersWorkflow.hooks.validate(
  async ({ cart }, { container }) => {
    const session = (cart as any)?.payment_collection?.payment_sessions?.find(
      (s: any) => s?.provider_id === WALLET_PROVIDER_ID
    )

    if (!session) {
      return new StepResponse<undefined, CompensationData>(undefined, null)
    }

    // The workflow also runs for carts that are already completed (it returns
    // the existing order). Never debit twice.
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: existing } = await query.graph({
      entity: "order_cart",
      fields: ["order_id"],
      filters: { cart_id: cart.id },
    })
    if (existing.length) {
      return new StepResponse<undefined, CompensationData>(undefined, null)
    }

    // The completion query only loads customer.id/email, so check the account
    // flag ourselves: guest carts can't spend a wallet.
    const customerId = (cart as any).customer_id ?? (cart as any).customer?.id
    const customer = customerId
      ? await container
          .resolve(Modules.CUSTOMER)
          .retrieveCustomer(customerId, { select: ["id", "has_account"] })
          .catch(() => null)
      : null
    if (!customerId || !customer?.has_account) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Sign in to your agency account to pay from your wallet"
      )
    }

    const amount = String(
      session.amount ?? (cart as any).payment_collection?.amount ?? cart.total
    )
    const currency_code = (cart.currency_code ?? "sar").toLowerCase()

    await applyWalletTransaction(container, {
      customer_id: customerId,
      type: "debit",
      reason: "order_payment",
      amount,
      currency_code,
      reference: cart.id,
      note: "Order payment",
      created_by: "system",
    })

    return new StepResponse<undefined, CompensationData>(undefined, {
      customer_id: customerId,
      amount,
      currency_code,
      cart_id: cart.id,
    })
  },
  async (data, { container }) => {
    if (!data) {
      return
    }
    await applyWalletTransaction(container, {
      customer_id: data.customer_id,
      type: "credit",
      reason: "reversal",
      amount: data.amount,
      currency_code: data.currency_code,
      reference: data.cart_id,
      note: "Checkout failed — payment returned to wallet",
      created_by: "system",
    })
  }
)
