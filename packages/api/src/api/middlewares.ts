import {
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import {
  AdminAdjustWallet,
  AdminReviewTopup,
  StoreCreateTopup,
} from "./validators/wallet"

export default defineMiddlewares({
  routes: [
    // Wallet routes belong to a signed-in agency (customer account).
    {
      matcher: "/store/wallet*",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/wallet/topups",
      method: ["POST"],
      middlewares: [validateAndTransformBody(StoreCreateTopup)],
    },
    {
      matcher: "/admin/wallet/topups/:id/approve",
      method: ["POST"],
      middlewares: [validateAndTransformBody(AdminReviewTopup)],
    },
    {
      matcher: "/admin/wallet/topups/:id/reject",
      method: ["POST"],
      middlewares: [validateAndTransformBody(AdminReviewTopup)],
    },
    {
      matcher: "/admin/wallet/wallets/:customer_id",
      method: ["POST"],
      middlewares: [validateAndTransformBody(AdminAdjustWallet)],
    },
  ],
})
