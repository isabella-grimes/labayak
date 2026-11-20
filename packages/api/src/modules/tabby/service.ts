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

type TabbyOptions = {
  secret_key: string
  merchant_code: string
  /** https://api.tabby.sa for Saudi merchants, https://api.tabby.ai for UAE/Kuwait */
  api_url?: string
}

/**
 * Tabby (pay in 4) — hosted checkout.
 * 1. initiatePayment creates a Tabby session and returns `web_url`.
 * 2. The storefront redirects the agency to Tabby.
 * 3. On return, cart completion calls authorizePayment, which checks the
 *    payment is AUTHORIZED at Tabby before any order is created.
 * Docs: https://docs.tabby.ai/pay-in-4-custom-integration/checkout-flow
 */
class TabbyPaymentProviderService extends AbstractPaymentProvider<TabbyOptions> {
  static identifier = "tabby"
  protected options_: TabbyOptions

  static validateOptions(options: Record<string, unknown>) {
    if (!options.secret_key || !options.merchant_code) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Tabby needs secret_key and merchant_code (TABBY_SECRET_KEY, TABBY_MERCHANT_CODE)"
      )
    }
  }

  constructor(container: Record<string, unknown>, options: TabbyOptions) {
    super(container, options)
    this.options_ = options
  }

  private url(path: string) {
    return `${(this.options_.api_url ?? "https://api.tabby.sa").replace(/\/$/, "")}${path}`
  }

  private async createSession(
    amount: unknown,
    currency_code: string,
    data: BnplCheckoutData,
    context: InitiatePaymentInput["context"]
  ) {
    const total = toMoney(amount)
    const customer: any = context?.customer
    const buyer = {
      name:
        data.buyer?.name ??
        [customer?.first_name, customer?.last_name].filter(Boolean).join(" "),
      email: data.buyer?.email ?? customer?.email,
      phone: data.buyer?.phone ?? customer?.phone,
    }

    const session: any = await bnplRequest("Tabby", this.url("/api/v2/checkout"), {
      method: "POST",
      token: this.options_.secret_key,
      body: {
        payment: {
          amount: total.toFixed(2),
          currency: currency_code.toUpperCase(),
          description: `Labayak order ${data.reference_id ?? ""}`.trim(),
          buyer,
          shipping_address: {
            city: data.shipping_address?.city ?? "Makkah",
            address: data.shipping_address?.address ?? "N/A",
            zip: data.shipping_address?.zip ?? "00000",
          },
          order: {
            reference_id: data.reference_id ?? `labayak-${Date.now()}`,
            items: (data.items ?? []).map((i) => ({
              title: i.title,
              quantity: i.quantity,
              unit_price: toMoney(i.unit_price).toFixed(2),
              category: i.category ?? "Travel",
              reference_id: i.reference_id ?? i.sku,
            })),
          },
          buyer_history: {
            registered_since:
              data.registered_since ??
              customer?.created_at ??
              new Date().toISOString(),
          },
        },
        lang: data.lang ?? "en",
        merchant_code: this.options_.merchant_code,
        merchant_urls: {
          success: data.success_url,
          cancel: data.cancel_url,
          failure: data.failure_url,
        },
      },
    })

    const webUrl =
      session?.configuration?.available_products?.installments?.[0]?.web_url
    if (session?.status !== "created" || !webUrl) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Tabby is not available for this order. Please choose another payment method."
      )
    }

    return {
      session_id: session.id as string,
      tabby_payment_id: session.payment?.id as string,
      web_url: webUrl as string,
      amount: total,
      currency_code: currency_code.toUpperCase(),
      reference_id: data.reference_id,
    }
  }

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    const data = clientCheckoutData(input.data)
    // A session is only created once the storefront sends the return URLs
    // (when the agency clicks "Pay with Tabby"), not on method selection.
    if (!data.success_url) {
      return { id: `tabby_pending_${Date.now()}`, data: { ...data }, status: "pending" }
    }
    const created = await this.createSession(
      input.amount,
      input.currency_code,
      data,
      input.context
    )
    return { id: created.tabby_payment_id, data: created, status: "requires_more" }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const data = clientCheckoutData(input.data)
    if (!data.success_url) {
      return { data: { ...data }, status: "pending" }
    }
    const created = await this.createSession(
      input.amount,
      input.currency_code,
      data,
      input.context
    )
    return { data: created, status: "requires_more" }
  }

  private async fetchStatus(data: Record<string, unknown>) {
    const id = data?.tabby_payment_id as string | undefined
    if (!id) {
      return { status: "pending" as PaymentSessionStatus, payment: undefined }
    }
    const payment: any = await bnplRequest(
      "Tabby",
      this.url(`/api/v2/payments/${id}`),
      { token: this.options_.secret_key }
    )
    const map: Record<string, PaymentSessionStatus> = {
      CREATED: "requires_more",
      AUTHORIZED: "authorized",
      CLOSED: "captured",
      REJECTED: "error",
      EXPIRED: "canceled",
    }
    // The Tabby payment must be for this session's amount (never another order's payment).
    if (!sameAmount(data.amount, data.currency_code, payment?.amount, payment?.currency)) {
      return { status: "error" as PaymentSessionStatus, payment }
    }
    return { status: map[String(payment.status).toUpperCase()] ?? "pending", payment }
  }

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    const { status, payment } = await this.fetchStatus(input.data ?? {})
    return {
      status,
      data: { ...(input.data ?? {}), tabby_status: payment?.status },
    }
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    const { status } = await this.fetchStatus(input.data ?? {})
    return { status, data: input.data }
  }

  async capturePayment(
    input: CapturePaymentInput
  ): Promise<CapturePaymentOutput> {
    const data = input.data ?? {}
    const capture = await bnplRequest(
      "Tabby",
      this.url(`/api/v2/payments/${data.tabby_payment_id}/captures`),
      {
        method: "POST",
        token: this.options_.secret_key,
        body: {
          amount: toMoney(data.amount).toFixed(2),
          reference_id: data.reference_id,
        },
      }
    )
    return { data: { ...data, capture } }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = input.data ?? {}
    const refund = await bnplRequest(
      "Tabby",
      this.url(`/api/v2/payments/${data.tabby_payment_id}/refunds`),
      {
        method: "POST",
        token: this.options_.secret_key,
        body: { amount: toMoney(input.amount).toFixed(2) },
      }
    )
    return { data: { ...data, last_refund: refund } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = input.data ?? {}
    if (data.tabby_payment_id) {
      const { status } = await this.fetchStatus(data)
      if (status === "authorized") {
        await bnplRequest(
          "Tabby",
          this.url(`/api/v2/payments/${data.tabby_payment_id}/close`),
          { method: "POST", token: this.options_.secret_key, body: {} }
        )
      }
    }
    return { data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    const { payment } = await this.fetchStatus(input.data ?? {})
    return { data: { ...(input.data ?? {}), tabby: payment } }
  }

  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    // Authorization is confirmed server-side on return from Tabby; webhooks
    // can be added later for agencies that close the tab before returning.
    return { action: "not_supported" }
  }
}

export default TabbyPaymentProviderService
