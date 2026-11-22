import { AdminCreateDepartment, AdminUpdateDepartment } from "./validators/departments"
import { StorePlaceSearch } from "./validators/places"
import { storeMessagingMiddlewares } from "./store/messages/middlewares"
import { vendorMessagingMiddlewares } from "./vendor/messages/middlewares"
import { adminMessagingMiddlewares } from "./admin/messages/middlewares"
import { VendorReadNotifications } from "./validators/notifications"
import {
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { StoreCreateTopup } from "./validators/wallet"
import { AdminSavePlugin, AdminSyncAccounting, AdminTestPlugin } from "./validators/plugins"
import {
  StoreBookHotel,
  StoreCreateHotelQuote,
  StoreHotelDetail,
  StoreHotelSearch,
} from "./validators/hotels"
import { AdminReviewOrderTransfer, StoreSubmitOrderTransfer } from "./validators/order-transfer"
import { VendorCreateAgent, VendorReviewTopup, VendorUpdateAgent, AdminCreateAgent, AdminUpdateAgent, AdminAdjustWallet } from "./validators/agencies"
import { AdminUpdateIntegrations, AdminTestEmail } from "./validators/integrations"
import {
  AdminReviewBooking,
  AdminUpdatePackage,
  AgentAddItem,
  AgentUpdatePackage,
  AdminAssign,
  AdminReviewPurchase,
  AgentPurchasePackage,
  AgentPurchasePayment,
  VendorUpdateDepartmentOrder,
  StoreBookingPayment,
  StoreCreateBooking,
  StoreFlightSearch,
  VendorCreateServiceType,
} from "./validators/packages"
import { loadSettings, settings } from "../lib/settings"
import { MedusaError } from "@medusajs/framework/utils"
import { AdminUpdateQuoteRequest, StoreCreateQuoteRequest } from "./validators/quote-request"
import { protectAccountType, tagNewCustomer } from "../lib/accounts/middleware"
import { blockSuspendedLogin, blockSuspendedSession, bodyEmail, rateLimit } from "../lib/security"
import { assertStrongSecrets } from "../lib/security/secrets"

// Refuse to serve with weak signing secrets in production.
assertStrongSecrets()
import {
  AdminCreateManagedListing,
  AdminFreezeProvider,
  AdminReviewDocument,
  VendorSubmitDocument,
  VendorUploadDocument,
  AdminReviewProviderType,
  AdminUpdateListing,
  AdminUpsertServiceType,
  VendorCreateListing,
  VendorRequestServiceTypes,
  VendorUpdateListing,
} from "./validators/provider-catalog"

const MINUTE = 60

export default defineMiddlewares({
  routes: [
    // Brute force and abuse: sign-in, password reset and sign-up attempts per
    // address and per account; costly supplier searches; quote spam.
    {
      matcher: "/auth/*/emailpass",
      method: ["POST"],
      middlewares: [
        rateLimit(
          { bucket: "login-ip", max: 60, windowSec: 10 * MINUTE },
          { bucket: "login-account", max: 10, windowSec: 15 * MINUTE, by: bodyEmail }
        ),
      ],
    },
    { matcher: "/auth/customer/emailpass", method: ["POST"], middlewares: [blockSuspendedLogin] },
    {
      matcher: "/auth/*/emailpass/*",
      method: ["POST"],
      middlewares: [
        rateLimit(
          { bucket: "auth-other-ip", max: 10, windowSec: 15 * MINUTE },
          { bucket: "auth-other-account", max: 5, windowSec: 15 * MINUTE, by: bodyEmail }
        ),
      ],
    },
    { matcher: "/store/customers", method: ["POST"], middlewares: [rateLimit({ bucket: "signup", max: 10, windowSec: 60 * MINUTE })] },
    { matcher: "/store/flights/search", method: ["POST"], middlewares: [rateLimit({ bucket: "flights", max: 40, windowSec: MINUTE })] },
    // Each call can run up to seven searches (cached for three hours).
    { matcher: "/store/flights/calendar", method: ["POST"], middlewares: [rateLimit({ bucket: "flights-cal", max: 8, windowSec: MINUTE })] },
    { matcher: "/store/hotels*", method: ["GET"], middlewares: [rateLimit({ bucket: "hotels", max: 60, windowSec: MINUTE })] },
    { matcher: "/store/places", method: ["GET"], middlewares: [rateLimit({ bucket: "places", max: 240, windowSec: MINUTE })] },
    { matcher: "/store/quote-requests", method: ["POST"], middlewares: [rateLimit({ bucket: "quotes", max: 6, windowSec: 10 * MINUTE })] },
    ...storeMessagingMiddlewares,
    ...vendorMessagingMiddlewares,
    ...adminMessagingMiddlewares,
    // Packages: agencies build them, a lead provider publishes them, customers book them.
    ...["/store/agent*", "/store/flights*", "/store/package-bookings*", "/store/packages/:id/bookings"].map((matcher) => ({
      matcher,
      middlewares: [authenticate("customer", ["session", "bearer"])],
    })),
    { matcher: "/store/agent/packages/draft/items", method: ["POST"], middlewares: [validateAndTransformBody(AgentAddItem)] },
    { matcher: "/store/agent/packages/:id", method: ["POST"], middlewares: [validateAndTransformBody(AgentUpdatePackage)] },
    { matcher: "/store/places", method: ["GET"], middlewares: [validateAndTransformQuery(StorePlaceSearch as any, {})] },
    { matcher: "/store/flights/search", method: ["POST"], middlewares: [validateAndTransformBody(StoreFlightSearch)] },
    { matcher: "/store/flights/calendar", method: ["POST"], middlewares: [validateAndTransformBody(StoreFlightSearch)] },
    { matcher: "/store/packages/:id/bookings", method: ["POST"], middlewares: [validateAndTransformBody(StoreCreateBooking)] },
    { matcher: "/store/package-bookings/:id", method: ["POST"], middlewares: [validateAndTransformBody(StoreBookingPayment)] },
    { matcher: "/vendor/department-orders/:id", method: ["POST"], middlewares: [validateAndTransformBody(VendorUpdateDepartmentOrder)] },
    { matcher: "/store/agent/packages/:id/purchase", method: ["POST"], middlewares: [validateAndTransformBody(AgentPurchasePackage)] },
    { matcher: "/store/agent/purchases/:id", method: ["POST"], middlewares: [validateAndTransformBody(AgentPurchasePayment)] },
    { matcher: "/admin/package-purchases/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminReviewPurchase)] },
    { matcher: "/admin/assignments", method: ["POST"], middlewares: [validateAndTransformBody(AdminAssign)] },
    { matcher: "/admin/departments", method: ["POST"], middlewares: [validateAndTransformBody(AdminCreateDepartment)] },
    { matcher: "/admin/departments/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdateDepartment)] },
    // Teams are created by the admin: nobody can open a new provider store.
    {
      matcher: "/vendor/sellers",
      method: ["POST"],
      middlewares: [
        (_req: any, res: any) =>
          res.status(403).json({ type: "not_allowed", message: "Teams are created by the Labayak admin. Ask your admin for an invitation." }),
      ],
    },
    { matcher: "/vendor/service-types", method: ["POST"], middlewares: [validateAndTransformBody(VendorCreateServiceType)] },
    { matcher: "/admin/packages/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdatePackage)] },
    { matcher: "/admin/package-bookings/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminReviewBooking)] },
    // Keep the integration settings (Admin → Integrations) fresh for every request.
    ...["/store*", "/admin*", "/vendor*"].map((matcher) => ({
      matcher,
      middlewares: [
        async (req: any, _res: any, next: any) => {
          await loadSettings(req.scope)
          next()
        },
      ],
    })),
    { matcher: "/admin/integrations", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdateIntegrations)] },
    // Hotel search can be switched off in Admin → Integrations.
    {
      matcher: "/store/hotels*",
      middlewares: [
        (_req: any, _res: any, next: any) => {
          if (!settings().hotels.enabled) {
            return next(new MedusaError(MedusaError.Types.NOT_ALLOWED, "Hotel search is switched off at the moment."))
          }
          next()
        },
      ],
    },
    // Provider freeze, documents and licences.
    { matcher: "/admin/providers/:seller_id/freeze", method: ["POST"], middlewares: [validateAndTransformBody(AdminFreezeProvider)] },
    { matcher: "/admin/provider-documents/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminReviewDocument)] },
    { matcher: "/vendor/provider/documents", method: ["POST"], middlewares: [validateAndTransformBody(VendorSubmitDocument)] },
    {
      matcher: "/vendor/provider/documents/upload",
      method: ["POST"],
      bodyParser: { sizeLimit: "8mb" },
      middlewares: [validateAndTransformBody(VendorUploadDocument)],
    },
    // Quotation requests: open to guests; signed-in buyers get theirs linked.
    {
      matcher: "/store/quote-requests",
      middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })],
    },
    { matcher: "/store/quote-requests", method: ["POST"], middlewares: [validateAndTransformBody(StoreCreateQuoteRequest)] },
    { matcher: "/admin/quote-requests/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdateQuoteRequest)] },
    // The site (publishable key) decides whether a new account is an agency.
    { matcher: "/store/customers", method: ["POST"], middlewares: [tagNewCustomer] },
    { matcher: "/store/customers/me", method: ["POST"], middlewares: [protectAccountType] },
    // Plugins (Admin → Plugins). The odoo sync route is matched before the generic :id one.
    { matcher: "/admin/plugins/odoo/sync", method: ["POST"], middlewares: [validateAndTransformBody(AdminSyncAccounting)] },
    { matcher: "/admin/plugins/:id/test", method: ["POST"], middlewares: [validateAndTransformBody(AdminTestPlugin)] },
    { matcher: "/admin/plugins/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminSavePlugin)] },
    // Agents belong to the team that created them; the admin can manage any agent too.
    { matcher: "/admin/agents", method: ["POST"], middlewares: [validateAndTransformBody(AdminCreateAgent)] },
    { matcher: "/admin/agents/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdateAgent)] },
    { matcher: "/admin/agents/:id/wallet", method: ["POST"], middlewares: [validateAndTransformBody(AdminAdjustWallet)] },
    { matcher: "/admin/agent-topups/:id", method: ["POST"], middlewares: [validateAndTransformBody(VendorReviewTopup)] },
    { matcher: "/vendor/agents", method: ["POST"], middlewares: [validateAndTransformBody(VendorCreateAgent)] },
    { matcher: "/vendor/agents/:id", method: ["POST"], middlewares: [validateAndTransformBody(VendorUpdateAgent)] },
    { matcher: "/vendor/agent-topups/:id", method: ["POST"], middlewares: [validateAndTransformBody(VendorReviewTopup)] },
    { matcher: "/admin/integrations/test-email", method: ["POST"], middlewares: [validateAndTransformBody(AdminTestEmail)] },
    { matcher: "/vendor/notifications/read", method: ["POST"], middlewares: [validateAndTransformBody(VendorReadNotifications)] },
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
    // Mercur 2.4.1 answers GET /vendor/sellers with 401 for a member who has
    // signed up but not created a store yet; the vendor panel reads that as an
    // expired session and logs them out before onboarding. Answer with an empty
    // list instead so new providers can reach the signup wizard.
    {
      matcher: "/vendor/sellers",
      method: ["GET"],
      middlewares: [
        authenticate("member", ["session", "bearer"], { allowUnregistered: true }),
        (req: any, res: any, next: any) => {
          if (req.auth_context?.auth_identity_id && !req.auth_context?.actor_id) {
            return res.json({ seller_members: [], count: 0, offset: 0, limit: 0 })
          }
          next()
        },
      ],
    },
    // Provider catalog: service types, provider applications, service listings.
    { matcher: "/admin/service-types", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpsertServiceType)] },
    { matcher: "/admin/service-types/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpsertServiceType)] },
    { matcher: "/admin/providers/:seller_id/service-types/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminReviewProviderType)] },
    { matcher: "/admin/service-listings", method: ["POST"], middlewares: [validateAndTransformBody(AdminCreateManagedListing)] },
    { matcher: "/admin/service-listings/:id", method: ["POST"], middlewares: [validateAndTransformBody(AdminUpdateListing)] },
    { matcher: "/vendor/provider/service-types", method: ["POST"], middlewares: [validateAndTransformBody(VendorRequestServiceTypes)] },
    { matcher: "/vendor/service-listings", method: ["POST"], middlewares: [validateAndTransformBody(VendorCreateListing)] },
    { matcher: "/vendor/service-listings/:id", method: ["POST"], middlewares: [validateAndTransformBody(VendorUpdateListing)] },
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
    // Runs after the routes' own authentication above.
    ...["/store/wallet*", "/store/hotels*", "/store/packages/:id/bookings", "/store/package-bookings*", "/store/agent*", "/store/flights*"].map((matcher) => ({
      matcher,
      middlewares: [blockSuspendedSession],
    })),
  ],
})
