import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  HOTEL_BOOKING_MODULE,
  HotelBookingModuleService,
} from "../../modules/hotel-booking"
import { liteApi, isLiteApiSandbox } from "../../lib/liteapi/client"
import { applyWalletTransactionStep } from "../wallet/steps/apply-wallet-transaction"
import { applyWalletTransaction } from "../wallet/utils/apply-transaction"

type Guest = { occupancyNumber: number; firstName: string; lastName: string; email: string; remarks?: string }
type Holder = { firstName: string; lastName: string; email: string; phone?: string }

export type BookHotelInput = {
  booking_id: string
  customer_id: string
  holder: Holder
  guests: Guest[]
}

/** The quote must belong to the agency, still be open, and name one guest per room. */
const validateQuoteStep = createStep(
  "validate-hotel-quote",
  async (input: BookHotelInput, { container }) => {
    const svc: HotelBookingModuleService = container.resolve(HOTEL_BOOKING_MODULE)
    const booking = await svc.retrieveHotelBooking(input.booking_id)

    if (booking.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Quote not found")
    }
    if (booking.status !== "quoted") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `This quote is already ${booking.status}`
      )
    }
    if (booking.quote_expires_at && new Date(booking.quote_expires_at) < new Date()) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This price has expired. Please search again."
      )
    }
    const rooms = (booking.rooms as unknown as any[]) ?? []
    const numbers = new Set(input.guests.map((g) => g.occupancyNumber))
    if (input.guests.length !== rooms.length || numbers.size !== rooms.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Provide one lead guest for each of the ${rooms.length} room(s)`
      )
    }
    return new StepResponse(booking)
  }
)

/**
 * Books with the supplier. If the call fails or times out we look the booking
 * up by our own reference before giving up, so a booking that did go through
 * is never treated as failed (which would refund the agency for a real room).
 */
const bookWithSupplierStep = createStep(
  "book-hotel-with-supplier",
  async (
    input: { booking: any; holder: Holder; guests: Guest[] },
    { container }
  ) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    let result: any
    try {
      const res = await liteApi.book({
        prebookId: input.booking.prebook_id,
        clientReference: input.booking.id,
        holder: input.holder,
        guests: input.guests,
      })
      result = res.data
    } catch (e) {
      logger.warn(
        `[hotels] Book call failed for ${input.booking.id}: ${(e as Error).message}. Checking supplier by reference…`
      )
      const found = await liteApi
        .findByClientReference(input.booking.id)
        .then((r) => r.data?.find((b: any) => b.status === "CONFIRMED"))
        .catch(() => undefined)
      if (!found) {
        throw e
      }
      result = found
    }

    if (result?.status !== "CONFIRMED") {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `The hotel did not confirm the booking (status ${result?.status ?? "unknown"})`
      )
    }

    return new StepResponse(
      {
        supplier_booking_id: result.bookingId as string,
        hotel_confirmation_code: (result.hotelConfirmationCode as string) ?? null,
        cancellation_policies: result.cancellationPolicies ?? null,
      },
      result.bookingId as string
    )
  },
  // A later step failed after the room was booked: release the room.
  async (supplierBookingId, { container }) => {
    if (!supplierBookingId) {
      return
    }
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    await liteApi.cancel(supplierBookingId).catch((e) =>
      logger.error(
        `[hotels] Could not release supplier booking ${supplierBookingId}: ${e.message}`
      )
    )
  }
)

const markBookingStep = createStep(
  "mark-hotel-booking",
  async (input: { id: string; data: Record<string, unknown> }, { container }) => {
    const svc: HotelBookingModuleService = container.resolve(HOTEL_BOOKING_MODULE)
    const before = await svc.retrieveHotelBooking(input.id)
    const updated = await svc.updateHotelBookings({ id: input.id, ...input.data } as any)
    return new StepResponse(updated, {
      id: input.id,
      status: before.status,
      supplier_booking_id: before.supplier_booking_id,
    })
  },
  async (prev, { container }) => {
    if (!prev) {
      return
    }
    const svc: HotelBookingModuleService = container.resolve(HOTEL_BOOKING_MODULE)
    await svc.updateHotelBookings(prev as any)
  }
)

/**
 * Pay from wallet → book with supplier → mark confirmed.
 * Any failure after the debit reverses it automatically (step compensation).
 */
export const bookHotelWorkflow = createWorkflow(
  "book-hotel",
  (input: BookHotelInput) => {
    const booking = validateQuoteStep(input)

    const debitInput = transform({ booking }, ({ booking }) => ({
      customer_id: booking.customer_id,
      type: "debit" as const,
      reason: "hotel_booking" as const,
      amount: booking.sell_amount as unknown as number,
      currency_code: booking.currency_code,
      reference: booking.id,
      note: `${booking.hotel_name} · ${booking.checkin} → ${booking.checkout}`,
      created_by: "system",
    }))
    const debit = applyWalletTransactionStep(debitInput)

    const supplierInput = transform({ booking, input }, ({ booking, input }) => ({
      booking,
      holder: input.holder,
      guests: input.guests,
    }))
    const supplier = bookWithSupplierStep(supplierInput)

    const markInput = transform(
      { booking, input, debit, supplier },
      ({ booking, input, debit, supplier }) => ({
        id: booking.id,
        data: {
          status: "confirmed",
          holder: input.holder,
          guests: input.guests,
          supplier_booking_id: supplier.supplier_booking_id,
          hotel_confirmation_code: supplier.hotel_confirmation_code,
          wallet_transaction_id: debit.transaction_id,
          sandbox: isLiteApiSandbox(),
        },
      })
    )
    const confirmed = markBookingStep(markInput)

    return new WorkflowResponse({ booking: confirmed, balance: debit.balance })
  }
)

/**
 * Cancel at the supplier, then credit the agency's wallet. The refund keeps the
 * same proportion as the supplier's refund, so Labayak's markup is returned
 * on the refunded part only.
 */
export async function cancelHotelBooking(
  container: any,
  input: { booking_id: string; customer_id?: string; cancelled_by: string }
) {
  const svc: HotelBookingModuleService = container.resolve(HOTEL_BOOKING_MODULE)
  const locking = container.resolve("locking")

  return locking.execute(`hotel-booking:${input.booking_id}`, async () => {
    const booking = await svc.retrieveHotelBooking(input.booking_id)
    if (input.customer_id && booking.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
    }
    if (booking.status !== "confirmed" || !booking.supplier_booking_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Only confirmed bookings can be cancelled (this one is ${booking.status})`
      )
    }

    const { data } = await liteApi.cancel(booking.supplier_booking_id)

    const net = Number(booking.net_amount)
    const sell = Number(booking.sell_amount)
    const supplierRefund = Math.max(0, Number(data.refund_amount ?? 0))
    const agencyRefund =
      net > 0 ? Math.min(sell, Math.round(sell * (supplierRefund / net) * 100) / 100) : 0
    const agencyFee = Math.round((sell - agencyRefund) * 100) / 100

    if (agencyRefund > 0) {
      await applyWalletTransaction(container, {
        customer_id: booking.customer_id,
        type: "credit",
        reason: "refund",
        amount: agencyRefund,
        currency_code: booking.currency_code,
        reference: booking.id,
        note: `Cancelled: ${booking.hotel_name}`,
        created_by: input.cancelled_by,
      })
    }

    return svc.updateHotelBookings({
      id: booking.id,
      status: "cancelled",
      refund_amount: agencyRefund,
      cancellation_fee: agencyFee,
      cancelled_at: new Date(),
    } as any)
  })
}
