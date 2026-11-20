import { withLock } from "../../../../../../lib/security"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { labayakBankAccounts } from "../../../../../../lib/bank"
import { notify } from "../../../../../../lib/notify"
import { costFor, purchaseView, type PackageItem } from "../../../../../../lib/packages"
import { applyWalletTransaction } from "../../../../../../workflows/wallet/utils/apply-transaction"
import type { AgentPurchasePackageType } from "../../../../../validators/packages"
import { own } from "../route"

/**
 * POST /store/agent/packages/:id/purchase { travellers, payment_method, … }
 * The agency buys the package for its own group at the departments' prices.
 * The items and cost are copied now, so later price changes don't affect it.
 *   wallet         paid at once from the agency's balance
 *   bank_transfer  waits for the transfer and the admin's confirmation
 * Once paid, the admin assigns the work to the departments.
 */
async function handlePost(req: MedusaRequest<AgentPurchasePackageType>, res: MedusaResponse) {
  const { svc, pkg, agency } = await own(req)
  const body = req.validatedBody
  const items = ((pkg.items as unknown) as PackageItem[]) ?? []
  if (!items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add at least one flight, hotel or service first")
  if (body.payment_method === "bank_transfer" && !labayakBankAccounts().length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Bank transfer isn't available at the moment")
  }
  const departure = body.departure_date ?? pkg.departure_date
  const ret = body.return_date ?? pkg.return_date
  if (departure && new Date(departure) < new Date()) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The departure date is in the past")
  }
  const cost = costFor(items, body.travellers)
  if (!(cost > 0)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "This package has no cost to pay")

  let purchase = await svc.createPackagePurchases({
    package_id: pkg.id,
    agency_customer_id: agency.id,
    agency_name: agency.company_name || [agency.first_name, agency.last_name].filter(Boolean).join(" ") || agency.email,
    package_title: pkg.title ?? "Umrah package",
    items: items as any,
    travellers: body.travellers,
    departure_date: departure ?? null,
    return_date: ret ?? null,
    group_name: body.group_name ?? null,
    notes: body.notes ?? null,
    cost_total: cost,
    currency_code: pkg.currency_code,
    payment_method: body.payment_method,
    payment_status: "unpaid",
    status: "pending",
  } as any)

  if (body.payment_method === "wallet") {
    try {
      const tx = await applyWalletTransaction(req.scope as any, {
        customer_id: agency.id,
        type: "debit",
        reason: "package_purchase",
        amount: cost,
        currency_code: pkg.currency_code,
        reference: purchase.id,
        note: `Package purchase: ${pkg.title ?? pkg.id} (${body.travellers} travellers)`,
        created_by: agency.id,
      })
      purchase = await svc.updatePackagePurchases({
        id: purchase.id,
        payment_status: "confirmed",
        status: "paid",
        wallet_transaction_id: tx.transaction_id,
        paid_at: new Date(),
        confirmed_by: "wallet",
        confirmed_at: new Date(),
      } as any)
    } catch (e) {
      // Not enough balance (or the wallet refused): no purchase is kept.
      await svc.softDeletePackagePurchases(purchase.id)
      throw e
    }
    notify.purchasePaid(req.scope, purchase as any)
  }
  // A package that is only bought (not on the customer site) leaves the builder.
  if (pkg.status === "draft") await svc.updateUmrahPackages({ id: pkg.id, status: "closed" })
  res.status(201).json({ purchase: purchaseView(purchase), bank_accounts: body.payment_method === "bank_transfer" ? labayakBankAccounts() : [] })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: MedusaRequest<AgentPurchasePackageType>, res: MedusaResponse) {
  return withLock(req.scope, `package:${req.params.id}`, () => handlePost(req, res))
}
