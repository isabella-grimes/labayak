import { AbstractPaymentProvider, MedusaError } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  PaymentSessionStatus,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { BnplCheckoutData, bnplRequest, clientCheckoutData, sameAmount, toMoney } from "../../lib/bnpl/http"

type TamaraOptions = {
  api_token: string
  /** https://api-sandbox.tamara.co while testing, https://api.tamara.co live */
  api_url?: string
  /** PAY_BY_INSTALMENTS (default) or PAY_NOW */
  payment_type?: string
  instalments?: number
}

/**
 * Tamara — hosted checkout.
 * 1. initiatePayment creates a checkout session and returns `checkout_url`.
 * 2. The storefront redirects the agency to Tamara.
 * 3. On return, cart completion calls authorizePayment: if Tamara approved the
 *    order we authorise it, so an order is only created for paid sessions.
 * Docs: https://docs.tamara.co/docs/direct-online-checkout
 */
class TamaraPaymentProviderService extends AbstractPaymentProvider<TamaraOptions> {
  static identifier = "tamara"
  protected options_: TamaraOptions

  static validateOptions(options: Record<string, unknown>) {
    if (!options.api_token) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Tamara needs api_token (TAMARA_API_TOKEN)"
      )
    }
  }

  constructor(container: Record<string, unknown>, options: TamaraOptions) {
    super(container, options)
    this.options_ = options
  }

  private url(path: string) {
    return `${(this.options_.api_url ?? "https://api-sandbox.tamara.co").replace(/\/$/, "")}${path}`
  }

  private money(amount: unknown, currency: string) {
    return { amount: toMoney(amount), currency: currency.toUpperCase() }
  }

  private async createSession(
    amount: unknown,
    currency_code: string,
    data: BnplCheckoutData,
    context: InitiatePaymentInput["context"]
  ) {
    const customer: any = context?.customer
    const currency = currency_code.toUpperCase()
    const [first, ...rest] = (data.buyer?.name ?? "").split(" ")
    const firstName = data.shipping_address?.first_name ?? customer?.first_name ?? first ?? "Agency"
    const lastName = data.shipping_address?.last_name ?? customer?.last_name ?? (rest.join(" ") || "Customer")

    const session: any = await bnplRequest("Tamara", this.url("/checkout"), {
      method: "POST",
      token: this.options_.api_token,
      body: {
        order_reference_id: data.reference_id ?? `labayak-${Date.now()}`,
        total_amount: this.money(amount, currency),
        shipping_amount: this.money(0, currency),
        tax_amount: this.money(0, currency),
        description: `Labayak order ${data.reference_id ?? ""}`.trim().slice(0, 256),
        country_code: (data.shipping_address?.country_code ?? "SA").toUpperCase(),
        payment_type: this.options_.payment_type ?? "PAY_BY_INSTALMENTS",
        instalments: this.options_.instalments ?? 4,
        locale: data.lang === "ar" ? "ar_SA" : "en_US",
        items: (data.items ?? []).map((i, idx) => ({
          reference_id: i.reference_id ?? `item-${idx + 1}`,
          type: "Digital",
          name: i.title,
          sku: i.sku ?? i.reference_id ?? `item-${idx + 1}`,
          quantity: i.quantity,
          unit_price: this.money(i.unit_price, currency),
          total_amount: this.money(Number(i.unit_price) * i.quantity, currency),
        })),
        consumer: {
          first_name: firstName,
          last_name: lastName,
          phone_number: data.buyer?.phone ?? customer?.phone,
          email: data.buyer?.email ?? customer?.email,
        },
        shipping_address: {
          first_name: firstName,
          last_name: lastName,
          line1: data.shipping_address?.address ?? "N/A",
          city: data.shipping_address?.city ?? "Makkah",
          country_code: (data.shipping_address?.country_code ?? "SA").toUpperCase(),
        },
        merchant_url: {
          success: data.success_url,
          failure: data.failure_url,
          cancel: data.cancel_url,
        },
      },
    })

    if (!session?.order_id || !session?.checkout_url) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Tamara is not available for this order. Please choose another payment method."
      )
    }

    return {
      tamara_order_id: session.order_id as string,
      checkout_id: session.checkout_id as string,
      web_url: session.checkout_url as string,
      amount: toMoney(amount),
      currency_code: currency,
      reference_id: data.reference_id,
    }
  }

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const data = clientCheckoutData(input.data)
    if (!data.success_url) {
      return { id: `tamara_pending_${Date.now()}`, data: { ...data }, status: "pending" }
    }
    const created = await this.createSession(input.amount, input.currency_code, data, input.context)
    return { id: created.tamara_order_id, data: created, status: "requires_more" }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const data = clientCheckoutData(input.data)
    if (!data.success_url) {
      return { data: { ...data }, status: "pending" }
    }
    const created = await this.createSession(input.amount, input.currency_code, data, input.context)
    return { data: created, status: "requires_more" }
  }

  private async getOrder(data: Record<string, unknown>) {
    const id = data?.tamara_order_id as string | undefined
    if (!id) {
      return undefined
    }
    return bnplRequest<any>("Tamara", this.url(`/merchants/orders/${id}`), {
      token: this.options_.api_token,
    })
  }

  private mapStatus(status?: string): PaymentSessionStatus {
    switch (String(status ?? "").toLowerCase()) {
      case "authorised":
        return "authorized"
      case "fully_captured":
      case "partially_captured":
        return "captured"
      case "declined":
        return "error"
      case "expired":
      case "canceled":
      case "cancelled":
        return "canceled"
      case "approved":
      case "new":
      default:
        return "requires_more"
    }
  }

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    const data = input.data ?? {}
    const order = await this.getOrder(data)
    // The Tamara order must be for this session's amount (never another order's).
    if (order && !sameAmount(data.amount, data.currency_code, order.total_amount?.amount, order.total_amount?.currency)) {
      return { status: "error", data: { ...data, tamara_status: "amount_mismatch" } }
    }
    let status = String(order?.status ?? "").toLowerCase()
    let auth: any

    // Tamara approved the agency; confirm it on our side so funds are reserved.
    if (status === "approved") {
      auth = await bnplRequest("Tamara", this.url(`/orders/${data.tamara_order_id}/authorise`), {
        method: "POST",
        token: this.options_.api_token,
      })
      status = String(auth?.status ?? "authorised").toLowerCase()
    }

    return {
      status: this.mapStatus(status),
      data: {
        ...data,
        tamara_status: status,
        auto_captured: Boolean(auth?.auto_captured),
      },
    }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const order = await this.getOrder(input.data ?? {})
    return { status: this.mapStatus(order?.status), data: input.data }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const data = input.data ?? {}
    if (data.auto_captured) {
      return { data }
    }
    const capture = await bnplRequest("Tamara", this.url("/payments/capture"), {
      method: "POST",
      token: this.options_.api_token,
      body: {
        order_id: data.tamara_order_id,
        total_amount: this.money(data.amount, String(data.currency_code ?? "SAR")),
        // Umrah services are not shipped; Tamara still requires the block.
        shipping_info: {
          shipped_at: new Date().toISOString(),
          shipping_company: "Labayak (digital service)",
        },
      },
    })
    return { data: { ...data, capture } }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = input.data ?? {}
    const refund = await bnplRequest(
      "Tamara",
      this.url(`/payments/simplified-refund/${data.tamara_order_id}`),
      {
        method: "POST",
        token: this.options_.api_token,
        body: {
          total_amount: this.money(input.amount, String(data.currency_code ?? "SAR")),
          comment: "Refund from Labayak",
        },
      }
    )
    return { data: { ...data, last_refund: refund } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = input.data ?? {}
    const order = await this.getOrder(data)
    if (order && this.mapStatus(order.status) === "authorized") {
      await bnplRequest("Tamara", this.url(`/orders/${data.tamara_order_id}/cancel`), {
        method: "POST",
        token: this.options_.api_token,
        body: {
          total_amount: this.money(data.amount, String(data.currency_code ?? "SAR")),
        },
      })
    }
    return { data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const order = await this.getOrder(input.data ?? {})
    return { data: { ...(input.data ?? {}), tamara: order } }
  }

  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    return { action: "not_supported" }
  }
}

export default TamaraPaymentProviderService
