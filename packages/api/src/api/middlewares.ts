import {
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import {
  AdminAdjustWallet,
  AdminReviewTopup,
  StoreCreateTopup,
} from "./validators/wallet"
import {
  StoreBookHotel,
  StoreCreateHotelQuote,
  StoreHotelDetail,
  StoreHotelSearch,
} from "./validators/hotels"
import { AdminReviewOrderTransfer, StoreSubmitOrderTransfer } from "./validators/order-transfer"
import { AdminReviewAgency } from "./validators/agencies"
import { protectAccountType, tagNewCustomer } from "../lib/accounts/middleware"

export default defineMiddlewares({
  routes: [
    // The site (publishable key) decides whether a new account is an agency.
    { matcher: "/store/customers", method: ["POST"], middlewares: [tagNewCustomer] },
    { matcher: "/store/customers/me", method: ["POST"], middlewares: [protectAccountType] },
    { matcher: "/admin/agencies/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminReviewAgency)] },
    // Customer-site orders paid by bank transfer.
    {
      matcher: "/store/order-groups/:id/bank-transfer",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/order-groups/:id/bank-transfer",
      method: ["POST"],
      middlewares: [validateAndTransformBody(StoreSubmitOrderTransfer)],
    },
    {
      matcher: "/admin/order-transfers/:id",
      method: ["POST"],
      middlewares: [validateAndTransformBody(AdminReviewOrderTransfer)],
    },
    // Hotels (LiteAPI): B2B prices are only shown to signed-in agencies.
    {
      matcher: "/store/hotels*",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/hotels",
      method: ["GET"],
      middlewares: [validateAndTransformQuery(StoreHotelSearch as any, {})],
    },
    {
      matcher: "/store/hotels/:id",
      method: ["GET"],
      middlewares: [validateAndTransformQuery(StoreHotelDetail as any, {})],
    },
    {
      matcher: "/store/hotels/quotes",
      method: ["POST"],
      middlewares: [validateAndTransformBody(StoreCreateHotelQuote)],
    },
    {
      matcher: "/store/hotels/bookings",
      method: ["POST"],
      middlewares: [validateAndTransformBody(StoreBookHotel)],
    },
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
