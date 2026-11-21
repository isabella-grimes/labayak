import { HttpTypes } from "@medusajs/types"

/** The store cart as the API returns it, plus the discount subtotal the totals use. */
export interface Cart extends HttpTypes.StoreCart {
  discount_subtotal?: number
}

export interface StoreCartLineItemOptimisticUpdate
  extends Partial<HttpTypes.StoreCartLineItem> {
  tax_total: number
}
