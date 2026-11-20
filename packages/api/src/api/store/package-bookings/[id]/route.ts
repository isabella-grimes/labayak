import { withLock } from "../../../../lib/security"
import { activePlugin, logPlugin } from "../../../../lib/plugins"
import { fetchMoyasarPayment, moyasarPaid, type MoyasarPayment } from "../../../../lib/plugins/moyasar"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../lib/notify"
import { MedusaError } from "@medusajs/framework/utils"
import { customerBookingView as bookingView, pkgService } from "../../../../lib/packages"
import { labayakBankAccounts } from "../../../../lib/bank"
import type { StoreBookingPaymentType } from "../../../validators/packages"

const STRIPE = "https://api.stripe.com/v1"

async function stripe(path: string, params?: Record<string, string>) {
  const key = process.env.STRIPE_API_KEY
  if (!key) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment isn't available at the moment")
  const res = await fetch(`${STRIPE}${path}`, {
    method: params ? "POST" : "GET",
    headers: { authorization: `Bearer ${key}`, ...(params ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: params ? new URLSearchParams(params).toString() : undefined,
  })
  const json: any = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, json?.error?.message ?? "The card payment could not be started")
  }
  return json
}

async function own(req: AuthenticatedMedusaRequest<any>) {
  const svc = pkgService(req)
  const [b] = await svc.listPackageBookings({ id: req.params.id, customer_id: req.auth_context.actor_id })
  if (!b) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
  return { svc, b }
}

const view = (b: any) => ({ ...bookingView(b), agent_note: undefined, provider_note: undefined })

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { b } = await own(req)
  res.json({ booking: view(b), bank_accounts: b.payment_method === "bank_transfer" ? labayakBankAccounts() : [] })
}

/**
 * POST /store/package-bookings/:id — pay for a booking, or cancel it.
 *   card_intent    start a Stripe card payment (returns the client secret)
 *   card_confirm   after the card form succeeds: checked with Stripe, never trusted from the browser
 *   moyasar_confirm  after Moyasar's form (mada, cards, Apple Pay, STC Pay): checked with Moyasar
 *   bank_transfer  "I've sent the money", with the transfer reference
 * Either way the booking then waits for an admin to confirm the payment.
 */
async function handlePost(req: AuthenticatedMedusaRequest<StoreBookingPaymentType>, res: MedusaResponse) {
  const { svc, b } = await own(req)
  const body = req.validatedBody
  if (b.status === "cancelled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This booking was cancelled")

  if (body.action === "cancel") {
    if (b.payment_status !== "unpaid" && b.payment_status !== "rejected") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This booking has a payment on it. Contact Labayak to cancel.")
    }
    const updated = await svc.updatePackageBookings({ id: b.id, status: "cancelled" } as any)
    const [p] = await svc.listUmrahPackages({ id: b.package_id })
    if (p) await svc.updateUmrahPackages({ id: p.id, seats_sold: Math.max(0, p.seats_sold - b.travellers) })
    notify.bookingCancelled(req.scope, updated as any)
    return res.json({ booking: view(updated) })
  }

  if (!["unpaid", "rejected"].includes(b.payment_status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This booking's payment has already been sent")
  }
  const amount = String(Math.round(Number(b.total) * 100))

  if (body.action === "moyasar_confirm") {
    const cfg = await activePlugin(req.scope, "moyasar")
    if (!cfg) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payments with Moyasar are not switched on")
    let payment: MoyasarPayment
    try {
      payment = await fetchMoyasarPayment(cfg, body.payment_id)
    } catch (e) {
      await logPlugin(req.scope, { plugin_id: "moyasar", event: "payment_check", status: "error", ref: b.id, message: (e as Error).message, external_id: body.payment_id })
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "We couldn't check the payment with Moyasar. Try again in a moment.")
    }
    if (!moyasarPaid(payment, Number(amount), b.currency_code, b.id)) {
      await logPlugin(req.scope, { plugin_id: "moyasar", event: "payment_check", status: "error", ref: b.id, message: `Not accepted: ${["paid", "captured"].includes(payment.status) ? `paid ${(payment.amount / 100).toFixed(2)} ${payment.currency} for ${payment.metadata?.booking_id ?? "no booking"}, expected ${(Number(amount) / 100).toFixed(2)} ${b.currency_code.toUpperCase()} for ${b.id}` : payment.status}${payment.source?.message ? ` (${payment.source.message})` : ""}`, external_id: payment.id })
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, payment.source?.message ? `The payment didn't go through: ${payment.source.message}` : "The payment has not gone through")
    }
    const updated = await svc.updatePackageBookings({ id: b.id, payment_method: "card", payment_reference: payment.id, payment_status: "submitted", paid_at: new Date(), admin_note: null } as any)
    await logPlugin(req.scope, { plugin_id: "moyasar", event: "payment_check", status: "ok", ref: b.id, message: `Paid ${(payment.amount / 100).toFixed(2)} ${payment.currency} by ${payment.source?.company || payment.source?.type || "card"}`, external_id: payment.id })
    notify.paymentSubmitted(req.scope, updated as any)
    return res.json({ booking: view(updated) })
  }

  if (body.action === "card_intent") {
    const pi = await stripe("/payment_intents", {
      amount,
      currency: b.currency_code,
      // Card only, no redirect-based methods: the card form confirms in place.
      "automatic_payment_methods[enabled]": "true",
      "automatic_payment_methods[allow_redirects]": "never",
      description: `Labayak package booking ${b.id}`,
      "metadata[booking_id]": b.id,
      receipt_email: b.email,
    })
    await svc.updatePackageBookings({ id: b.id, payment_method: "card", payment_reference: pi.id } as any)
    return res.json({ client_secret: pi.client_secret })
  }

  if (body.action === "card_confirm") {
    if (!b.payment_reference?.startsWith("pi_")) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "No card payment was started")
    const pi = await stripe(`/payment_intents/${b.payment_reference}`)
    if (pi.status !== "succeeded" || String(pi.amount_received) !== amount || pi.metadata?.booking_id !== b.id) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The card payment has not gone through")
    }
    const updated = await svc.updatePackageBookings({ id: b.id, payment_status: "submitted", paid_at: new Date(), admin_note: null } as any)
    notify.paymentSubmitted(req.scope, updated as any)
    return res.json({ booking: view(updated) })
  }

  // bank_transfer
  const updated = await svc.updatePackageBookings({
    id: b.id,
    payment_method: "bank_transfer",
    payment_status: "submitted",
    bank_name: body.bank_name,
    payment_reference: body.reference,
    paid_at: new Date(),
    admin_note: null,
  } as any)
  notify.paymentSubmitted(req.scope, updated as any)
  res.json({ booking: view(updated) })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<StoreBookingPaymentType>, res: MedusaResponse) {
  return withLock(req.scope, `package-booking:${req.params.id}`, () => handlePost(req, res))
}
