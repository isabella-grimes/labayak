import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BANK_TRANSFER_PROVIDER_ID } from "../modules/wallet-payment/constants"
import { ORDER_TRANSFER_MODULE, OrderTransferModuleService } from "../modules/order-transfer"

/** Opens a bank-transfer record for orders placed with "Pay by bank transfer". */
export default async function orderTransferCreated({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const svc: OrderTransferModuleService = container.resolve(ORDER_TRANSFER_MODULE)

  const { data: groups } = await query.graph({
    entity: "order_group",
    fields: ["id", "cart_id", "customer_id"],
    filters: { id: data.id },
  })
  const group = groups[0] as any
  if (!group?.cart_id) {
    return
  }

  let payment: any
  let cart: any
  for (let attempt = 0; attempt < 5 && !payment; attempt++) {
    if (attempt) {
      await new Promise((r) => setTimeout(r, 1000))
    }
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["id", "customer_id", "currency_code", "payment_collection.payments.provider_id", "payment_collection.payments.amount"],
      filters: { id: group.cart_id },
    })
    cart = carts[0]
    payment = cart?.payment_collection?.payments?.find((p: any) => p.provider_id === BANK_TRANSFER_PROVIDER_ID)
    if (cart?.payment_collection?.payments?.length && !payment) {
      return // paid another way
    }
  }
  if (!payment) {
    return
  }

  const [existing] = await svc.listOrderTransfers({ order_group_id: group.id })
  if (existing) {
    return
  }
  await svc.createOrderTransfers({
    order_group_id: group.id,
    cart_id: cart.id,
    customer_id: cart.customer_id ?? group.customer_id ?? null,
    amount: payment.amount,
    currency_code: cart.currency_code ?? "sar",
    status: "awaiting_transfer",
  } as any)
}

export const config: SubscriberConfig = {
  event: "order_group.created",
}
