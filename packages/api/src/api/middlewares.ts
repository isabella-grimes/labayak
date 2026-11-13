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

export default defineMiddlewares({
  routes: [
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
