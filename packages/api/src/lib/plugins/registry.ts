/**
 * Labayak's plugins. Each is built in and ready: the admin switches it on in
 * Admin → Plugins and enters its keys. Secret fields are stored encrypted and
 * never shown again in full.
 *
 * Outside services are reached at their real addresses; each base URL can be
 * pointed elsewhere with an env variable (used for local testing).
 */
export type FieldType = "text" | "secret" | "select" | "multiselect" | "boolean" | "number"

export type PluginField = {
  key: string
  label: string
  type: FieldType
  required?: boolean
  help?: string
  placeholder?: string
  options?: { value: string; label: string }[]
  default?: unknown
}

export type PluginCategory = "payments" | "messaging" | "analytics" | "accounting"

export type PluginDef = {
  id: string
  name: string
  category: PluginCategory
  summary: string
  docs_url: string
  fields: PluginField[]
  /** Can send a test (message, connection check) from the panel. */
  testable: boolean
  test_label?: string
  /** A test needs a phone number or email to send to. */
  test_needs?: "phone"
}

const SITES: PluginField = {
  key: "sites",
  label: "Show on",
  type: "multiselect",
  options: [
    { value: "b2c", label: "Customer site" },
    { value: "b2b", label: "Agents site" },
  ],
  default: ["b2c"],
}

export const PLUGINS: PluginDef[] = [
  {
    id: "moyasar",
    name: "Moyasar payments",
    category: "payments",
    summary:
      "Customers pay for packages with mada, Visa/Mastercard, Apple Pay or STC Pay. Each payment is checked with Moyasar on the server before the booking moves on. When on, it replaces Stripe for card payments on the customer site.",
    docs_url: "https://docs.moyasar.com",
    fields: [
      { key: "publishable_key", label: "Publishable key", type: "text", required: true, placeholder: "pk_test_…", help: "Shown to the browser to open the payment form." },
      { key: "secret_key", label: "Secret key", type: "secret", required: true, placeholder: "sk_test_…", help: "Used only on the server to check payments." },
      {
        key: "methods",
        label: "Payment methods",
        type: "multiselect",
        options: [
          { value: "creditcard", label: "mada and cards" },
          { value: "applepay", label: "Apple Pay (verify your domain with Moyasar first)" },
          { value: "stcpay", label: "STC Pay" },
        ],
        default: ["creditcard"],
      },
    ],
    testable: true,
    test_label: "Check the keys",
  },
  {
    id: "whatsapp",
    name: "WhatsApp (Meta Cloud API)",
    category: "messaging",
    summary:
      "Sends booking, payment, order and wallet updates to customers and agents on WhatsApp. Uses one approved message template with a single text variable ({{1}}), in Arabic or English.",
    docs_url: "https://developers.facebook.com/docs/whatsapp/cloud-api",
    fields: [
      { key: "phone_number_id", label: "Phone number ID", type: "text", required: true, help: "From WhatsApp Manager → API setup." },
      { key: "access_token", label: "Permanent access token", type: "secret", required: true },
      { key: "template_name", label: "Template name", type: "text", required: true, default: "labayak_update", help: "An approved Utility template whose body is just {{1}}." },
      {
        key: "template_language",
        label: "Template language",
        type: "select",
        options: [
          { value: "ar", label: "Arabic (ar)" },
          { value: "en", label: "English (en)" },
          { value: "en_US", label: "English US (en_US)" },
        ],
        default: "ar",
      },
      {
        key: "audience",
        label: "Send to",
        type: "multiselect",
        options: [
          { value: "customers", label: "Customers (bookings)" },
          { value: "agents", label: "Agents (purchases, sales, wallet)" },
        ],
        default: ["customers", "agents"],
      },
    ],
    testable: true,
    test_label: "Send a test message",
    test_needs: "phone",
  },
  {
    id: "unifonic",
    name: "SMS (Unifonic)",
    category: "messaging",
    summary: "Sends the same updates by SMS through Unifonic, Saudi Arabia's main SMS provider. Use it alongside WhatsApp or on its own.",
    docs_url: "https://docs.unifonic.com",
    fields: [
      { key: "app_sid", label: "AppSid", type: "secret", required: true },
      { key: "sender_id", label: "Sender name", type: "text", required: true, placeholder: "Labayak", help: "Registered with Unifonic and CST." },
      {
        key: "language",
        label: "SMS language",
        type: "select",
        options: [
          { value: "ar", label: "Arabic" },
          { value: "en", label: "English" },
        ],
        default: "ar",
      },
      {
        key: "audience",
        label: "Send to",
        type: "multiselect",
        options: [
          { value: "customers", label: "Customers (bookings)" },
          { value: "agents", label: "Agents (purchases, sales, wallet)" },
        ],
        default: ["customers"],
      },
    ],
    testable: true,
    test_label: "Send a test SMS",
    test_needs: "phone",
  },
  {
    id: "google_analytics",
    name: "Google Analytics 4",
    category: "analytics",
    summary: "Visits and page views on the storefronts. Loads after the page is ready so it doesn't slow the site.",
    docs_url: "https://support.google.com/analytics/answer/9304153",
    fields: [{ key: "measurement_id", label: "Measurement ID", type: "text", required: true, placeholder: "G-XXXXXXXXXX" }, SITES],
    testable: false,
  },
  {
    id: "meta_pixel",
    name: "Meta Pixel",
    category: "analytics",
    summary: "Measures Facebook and Instagram ads: page views on the storefronts.",
    docs_url: "https://www.facebook.com/business/help/952192354843755",
    fields: [{ key: "pixel_id", label: "Pixel ID", type: "text", required: true, placeholder: "123456789012345" }, SITES],
    testable: false,
  },
  {
    id: "tawk",
    name: "Live chat (Tawk.to)",
    category: "analytics",
    summary: "A free live-chat bubble on the storefronts so visitors can talk to Labayak's team. Loads after the page is ready.",
    docs_url: "https://help.tawk.to",
    fields: [
      { key: "property_id", label: "Property ID", type: "text", required: true, help: "From the widget code: embed.tawk.to/PROPERTY_ID/WIDGET_ID" },
      { key: "widget_id", label: "Widget ID", type: "text", required: true, default: "default" },
      SITES,
    ],
    testable: false,
  },
  {
    id: "odoo",
    name: "Accounting (Odoo) with ZATCA",
    category: "accounting",
    summary:
      "Sends an invoice to Odoo for every paid customer booking and every paid agent purchase, with the customer, travellers and VAT. With Odoo's Saudi e-invoicing (l10n_sa_edi) switched on, Odoo signs and reports them to ZATCA.",
    docs_url: "https://www.odoo.com/documentation/18.0/applications/finance/fiscal_localizations/saudi_arabia.html",
    fields: [
      { key: "url", label: "Odoo address", type: "text", required: true, placeholder: "https://yourcompany.odoo.com" },
      { key: "database", label: "Database", type: "text", required: true },
      { key: "username", label: "User (login email)", type: "text", required: true },
      { key: "api_key", label: "API key", type: "secret", required: true, help: "Odoo → Preferences → Account security → New API key." },
      {
        key: "tax_id",
        label: "VAT tax ID in Odoo (optional)",
        type: "number",
        help: "The id of your 15% sales tax. Labayak prices already include VAT, so set that tax to “Included in price” in Odoo. Leave empty to send lines without tax.",
      },
      {
        key: "sync",
        label: "Send",
        type: "multiselect",
        options: [
          { value: "bookings", label: "Customer bookings (when payment is confirmed)" },
          { value: "purchases", label: "Agent purchases (when paid)" },
        ],
        default: ["bookings", "purchases"],
      },
    ],
    testable: true,
    test_label: "Check the connection",
  },
]

export const pluginDef = (id: string) => PLUGINS.find((p) => p.id === id)

export const CATEGORY_NAMES: Record<PluginCategory, string> = {
  payments: "Payments",
  messaging: "WhatsApp & SMS",
  analytics: "Analytics & live chat",
  accounting: "Accounting & ZATCA",
}
