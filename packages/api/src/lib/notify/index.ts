import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { PROVIDER_NOTIFICATION_MODULE, ProviderNotificationModuleService } from "../../modules/provider-notification"
import { UMRAH_PACKAGE_MODULE } from "../../modules/umrah-package"
import { loadSettings } from "../settings"
import { sendEmail, type Email } from "./email"

/**
 * Who hears about what, in one place. Each function is called right after
 * the change it reports has been saved, and never throws: a failed email or
 * notification must not undo or block the booking step itself.
 *
 *   - customers: email at every step of their booking
 *   - agencies: email when the provider answers a package, and when a paid
 *     booking arrives for them
 *   - providers: a notification in their panel, also emailed
 *   - admin: email when a payment is waiting to be checked
 */

type Container = { resolve: (k: string) => any }

const env = (k: string, d: string) => (process.env[k] || d).replace(/\/$/, "")
export const urls = () => ({
  store: env("LABAYAK_STORE_URL", "http://localhost:3000"),
  agents: env("LABAYAK_AGENTS_URL", "http://localhost:3001"),
  provider: env("MERCUR_VENDOR_URL", "http://localhost:7001/seller"),
  admin: env("LABAYAK_ADMIN_URL", "http://localhost:7000/dashboard"),
})

const sar = (n: number | string) => `SAR ${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const ref = (id: string) => id.slice(-8).toUpperCase()
const sentence = (t: string) => (/[.!?؟]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`)

function quietly(container: Container, what: string, run: () => Promise<unknown>) {
  run().catch((e) => container.resolve("logger").warn(`[notify] ${what} failed: ${(e as Error).message}`))
}

async function seller(container: Container, id: string | null | undefined) {
  if (!id) return null
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "seller", fields: ["id", "name", "email"], filters: { id } })
  return (data[0] as { id: string; name: string; email: string | null } | undefined) ?? null
}

async function customerEmail(container: Container, id: string | null | undefined) {
  if (!id) return null
  const c = await container.resolve(Modules.CUSTOMER).retrieveCustomer(id, { select: ["email"] }).catch(() => null)
  return (c?.email as string | undefined) ?? null
}

type ProviderNote = {
  kind: string
  title: string
  title_ar: string
  body: string
  body_ar: string
  link: string
  dedupe_key?: string
}

/** A notification in the provider's panel, also emailed to the provider. */
export async function notifyProvider(container: Container, sellerId: string | null | undefined, n: ProviderNote, email = true) {
  if (!sellerId) return
  const svc: ProviderNotificationModuleService = container.resolve(PROVIDER_NOTIFICATION_MODULE)
  if (n.dedupe_key) {
    const [seen] = await svc.listProviderNotifications({ dedupe_key: n.dedupe_key })
    if (seen) return
  }
  await svc.createProviderNotifications({ seller_id: sellerId, ...n, dedupe_key: n.dedupe_key ?? null })
  if (!email) return
  const s = await seller(container, sellerId)
  const button = { url: `${urls().provider}${n.link}` }
  await sendEmail(container, {
    to: s?.email,
    subject: n.title,
    subject_ar: n.title_ar,
    en: { heading: n.title, lines: [n.body], button: { ...button, label: "Open the provider panel" } },
    ar: { heading: n.title_ar, lines: [n.body_ar], button: { ...button, label: "افتح لوحة مقدم الخدمة" } },
  })
}

const send = (container: Container, email: Email) => sendEmail(container, email)

const title = (p: Pkg) => p.title || "your package"
const titleAr = (p: Pkg) => p.title_ar || p.title || "باقتك"

async function pkgOf(container: Container, id: string): Promise<Pkg> {
  const [p] = await container.resolve(UMRAH_PACKAGE_MODULE).listUmrahPackages({ id })
  return p ?? { id, title: null }
}

type Pkg = { id: string; title: string | null; title_ar?: string | null; lead_seller_id?: string | null; agency_customer_id?: string | null; agency_name?: string | null; provider_note?: string | null }
type Booking = {
  id: string
  package_id: string
  email: string
  lead_name: string
  travellers: number
  total: number | string
  payment_method: string
  admin_note?: string | null
  agency_customer_id?: string | null
  lead_seller_id?: string | null
}

export const notify = {
  /** An agency sent a package to its lead provider. */
  packageSubmitted(container: Container, p: Pkg) {
    quietly(container, "package submitted", () =>
      notifyProvider(container, p.lead_seller_id, {
        kind: "package_request",
        title: `New package request: ${title(p)}`,
        title_ar: `طلب باقة جديد: ${titleAr(p)}`,
        body: `${p.agency_name ?? "An agency"} sent you a package to check. Accept it and publish it to the customer site, or send it back with a note.`,
        body_ar: `أرسلت ${p.agency_name ?? "وكالة"} باقة لمراجعتها. اقبلها وانشرها في موقع العملاء، أو أعدها مع ملاحظة.`,
        link: "/package-requests",
      })
    )
  },

  /** The provider accepted, published or sent back an agency's package. */
  packageReviewed(container: Container, p: Pkg, action: "accept" | "reject" | "publish") {
    quietly(container, "package reviewed", async () => {
      const to = await customerEmail(container, p.agency_customer_id)
      const link = { url: `${urls().agents}/agent/packages` }
      const text = {
        accept: ["Your package was accepted", "تم قبول باقتك", "The provider accepted your package. It will appear on the customer site once published.", "قبل مقدم الخدمة باقتك، وستظهر في موقع العملاء بعد نشرها."],
        publish: ["Your package is live", "باقتك منشورة الآن", "The provider published your package on the Labayak customer site. Customers can now book it.", "نشر مقدم الخدمة باقتك في موقع لبيك للعملاء، ويمكن للعملاء حجزها الآن."],
        reject: ["Your package was sent back", "أُعيدت باقتك إليك", "The provider sent your package back. Change it and send it again.", "أعاد مقدم الخدمة باقتك. عدّلها وأرسلها مرة أخرى."],
      }[action]
      const note = p.provider_note ? [`Note from the provider: ${p.provider_note}`] : []
      const noteAr = p.provider_note ? [`ملاحظة مقدم الخدمة: ${p.provider_note}`] : []
      await send(container, {
        to,
        subject: `${text[0]}: ${title(p)}`,
        subject_ar: text[1],
        en: { heading: text[0], lines: [`“${title(p)}”`, text[2], ...note], button: { ...link, label: "Open my packages" } },
        ar: { heading: text[1], lines: [`«${titleAr(p)}»`, text[3], ...noteAr], button: { ...link, label: "افتح باقاتي" } },
      })
    })
  },

  /** A customer booked a package. */
  bookingCreated(container: Container, b: Booking, bankAccounts: { bank_name?: string; account_name?: string; iban?: string; account_number?: string }[]) {
    quietly(container, "booking created", async () => {
      const p = await pkgOf(container, b.package_id)
      const link = { url: `${urls().store}/packages/bookings/${b.id}` }
      const bank =
        b.payment_method === "bank_transfer" && bankAccounts.length
          ? bankAccounts.map((a) => [a.bank_name, a.account_name, a.iban && `IBAN ${a.iban}`, a.account_number && `Account ${a.account_number}`].filter(Boolean).join(" · "))
          : []
      await send(container, {
        to: b.email,
        subject: `Booking ${ref(b.id)} received`,
        subject_ar: `تم استلام الحجز ${ref(b.id)}`,
        en: {
          heading: `Thank you, ${b.lead_name}`,
          lines: [
            `We received your booking for “${title(p)}”: ${b.travellers} traveller(s), ${sar(b.total)}.`,
            b.payment_method === "bank_transfer"
              ? "Please transfer the total to Labayak's account below, then enter the transfer reference on your booking page."
              : "Please complete the payment on your booking page.",
            ...bank,
          ],
          button: { ...link, label: "Open my booking" },
        },
        ar: {
          heading: `شكراً لك، ${b.lead_name}`,
          lines: [
            `استلمنا حجزك لباقة «${titleAr(p)}»: ${b.travellers} مسافر، ${sar(b.total)}.`,
            b.payment_method === "bank_transfer"
              ? "يرجى تحويل المبلغ إلى حساب لبيك أدناه، ثم إدخال رقم الحوالة في صفحة حجزك."
              : "يرجى إكمال الدفع من صفحة حجزك.",
            ...bank,
          ],
          button: { ...link, label: "افتح حجزي" },
        },
      })
    })
  },

  /** A customer paid by card or reported a bank transfer: the admin checks it. */
  paymentSubmitted(container: Container, b: Booking) {
    quietly(container, "payment submitted", async () => {
      const p = await pkgOf(container, b.package_id)
      const s = await loadSettings(container)
      const link = { url: `${urls().admin}/package-bookings` }
      const how = b.payment_method === "card" ? "card" : "bank transfer"
      await send(container, {
        to: s.email.admin_email,
        subject: `Payment to confirm: ${sar(b.total)} (${ref(b.id)})`,
        subject_ar: "دفعة بانتظار التأكيد",
        en: {
          heading: "A payment is waiting to be confirmed",
          lines: [`${b.lead_name} paid ${sar(b.total)} by ${how} for “${title(p)}”. Check that the money arrived, then confirm it.`],
          button: { ...link, label: "Open package bookings" },
        },
        ar: {
          heading: "دفعة بانتظار التأكيد",
          lines: [`دفع ${b.lead_name} مبلغ ${sar(b.total)} ${b.payment_method === "card" ? "بالبطاقة" : "بالتحويل البنكي"} لباقة «${titleAr(p)}». تأكد من وصول المبلغ ثم أكّد الدفعة.`],
          button: { ...link, label: "افتح حجوزات الباقات" },
        },
      })
    })
  },

  /** The admin confirmed the payment: the agency takes over. */
  paymentConfirmed(container: Container, b: Booking) {
    quietly(container, "payment confirmed", async () => {
      const p = await pkgOf(container, b.package_id)
      const mine = { url: `${urls().store}/packages/bookings/${b.id}` }
      await send(container, {
        to: b.email,
        subject: `Payment confirmed for booking ${ref(b.id)}`,
        subject_ar: `تم تأكيد الدفع للحجز ${ref(b.id)}`,
        en: {
          heading: "Your payment is confirmed",
          lines: [`Labayak received ${sar(b.total)} for “${title(p)}”.`, `${p.agency_name ?? "Your agency"} will contact you to complete your documents and guide you through the trip.`],
          button: { ...mine, label: "Open my booking" },
        },
        ar: {
          heading: "تم تأكيد دفعتك",
          lines: [`استلمت لبيك مبلغ ${sar(b.total)} لباقة «${titleAr(p)}».`, `ستتواصل معك ${p.agency_name ?? "وكالتك"} لإكمال مستنداتك وإرشادك خلال الرحلة.`],
          button: { ...mine, label: "افتح حجزي" },
        },
      })
      const agency = await customerEmail(container, b.agency_customer_id)
      const bookings = { url: `${urls().agents}/agent/bookings` }
      await send(container, {
        to: agency,
        subject: `New paid booking: ${title(p)} (${ref(b.id)})`,
        subject_ar: "حجز جديد مدفوع",
        en: {
          heading: "A customer booked and paid",
          lines: [`${b.lead_name} booked “${title(p)}” for ${b.travellers} traveller(s), and Labayak confirmed the payment of ${sar(b.total)}.`, "Please contact the customer, complete their documents and hand the booking over to the provider."],
          button: { ...bookings, label: "Open bookings" },
        },
        ar: {
          heading: "عميل حجز ودفع",
          lines: [`حجز ${b.lead_name} باقة «${titleAr(p)}» لعدد ${b.travellers} مسافر، وأكدت لبيك دفع ${sar(b.total)}.`, "يرجى التواصل مع العميل وإكمال مستنداته ثم تسليم الحجز إلى مقدم الخدمة."],
          button: { ...bookings, label: "افتح الحجوزات" },
        },
      })
      await notifyProvider(
        container,
        b.lead_seller_id,
        {
          kind: "booking_paid",
          title: `Paid booking: ${title(p)}`,
          title_ar: `حجز مدفوع: ${titleAr(p)}`,
          body: `${b.travellers} traveller(s) booked your package. The agency is completing their documents and will hand the booking over to you.`,
          body_ar: `حجز ${b.travellers} مسافر باقتك. تكمل الوكالة مستنداتهم ثم تسلّم الحجز إليك.`,
          link: "/package-bookings",
        },
        false
      )
    })
  },

  /** The admin could not find the payment. */
  paymentRejected(container: Container, b: Booking) {
    quietly(container, "payment rejected", async () => {
      const p = await pkgOf(container, b.package_id)
      const link = { url: `${urls().store}/packages/bookings/${b.id}` }
      const note = b.admin_note ? [`Note from Labayak: ${b.admin_note}`] : []
      await send(container, {
        to: b.email,
        subject: `We couldn't confirm your payment (${ref(b.id)})`,
        subject_ar: "لم نتمكن من تأكيد دفعتك",
        en: { heading: "We couldn't confirm your payment", lines: [`Your payment for “${title(p)}” could not be confirmed. Please check the details and pay again from your booking page.`, ...note], button: { ...link, label: "Open my booking" } },
        ar: { heading: "لم نتمكن من تأكيد دفعتك", lines: [`تعذر تأكيد دفعتك لباقة «${titleAr(p)}». يرجى مراجعة البيانات والدفع مرة أخرى من صفحة حجزك.`, ...(b.admin_note ? [`ملاحظة لبيك: ${b.admin_note}`] : [])], button: { ...link, label: "افتح حجزي" } },
      })
    })
  },

  /** The agency moved a booking on: documents started, or handed to the provider. */
  agencyStep(container: Container, b: Booking, status: "documents" | "with_provider") {
    quietly(container, "agency step", async () => {
      const p = await pkgOf(container, b.package_id)
      if (status === "documents") {
        const link = { url: `${urls().store}/packages/bookings/${b.id}` }
        await send(container, {
          to: b.email,
          subject: `Your documents are being prepared (${ref(b.id)})`,
          subject_ar: "جارٍ تجهيز مستنداتك",
          en: { heading: "Your documents are being prepared", lines: [`${p.agency_name ?? "Your agency"} has started your documents for “${title(p)}”. They will contact you for anything they need.`], button: { ...link, label: "Open my booking" } },
          ar: { heading: "جارٍ تجهيز مستنداتك", lines: [`بدأت ${p.agency_name ?? "وكالتك"} تجهيز مستنداتك لباقة «${titleAr(p)}»، وستتواصل معك لأي شيء تحتاجه.`], button: { ...link, label: "افتح حجزي" } },
        })
        return
      }
      await notifyProvider(container, b.lead_seller_id, {
        kind: "booking_handed_over",
        title: `Booking handed to you: ${title(p)}`,
        title_ar: `حجز مُسلَّم إليك: ${titleAr(p)}`,
        body: `${p.agency_name ?? "The agency"} completed the documents for ${b.lead_name} (${b.travellers} traveller(s)) and handed the booking to you to complete.`,
        body_ar: `أكملت ${p.agency_name ?? "الوكالة"} مستندات ${b.lead_name} (${b.travellers} مسافر) وسلّمت الحجز إليك لإكماله.`,
        link: "/package-bookings",
      })
    })
  },

  /** The provider completed the booking. */
  bookingCompleted(container: Container, b: Booking) {
    quietly(container, "booking completed", async () => {
      const p = await pkgOf(container, b.package_id)
      await send(container, {
        to: b.email,
        subject: `Booking ${ref(b.id)} completed`,
        subject_ar: `اكتمل الحجز ${ref(b.id)}`,
        en: { heading: "Your booking is complete", lines: [`Everything for “${title(p)}” is ready. May Allah accept your Umrah.`], button: { url: `${urls().store}/packages/bookings/${b.id}`, label: "Open my booking" } },
        ar: { heading: "اكتمل حجزك", lines: [`كل شيء لباقة «${titleAr(p)}» جاهز. تقبّل الله عمرتك.`], button: { url: `${urls().store}/packages/bookings/${b.id}`, label: "افتح حجزي" } },
      })
    })
  },

  /** A booking was cancelled (by the customer before paying, or by the admin). */
  bookingCancelled(container: Container, b: Booking) {
    quietly(container, "booking cancelled", async () => {
      const p = await pkgOf(container, b.package_id)
      const lines = [`Your booking for “${title(p)}” was cancelled.`, ...(b.admin_note ? [`Note from Labayak: ${b.admin_note}`] : [])]
      const linesAr = [`أُلغي حجزك لباقة «${titleAr(p)}».`, ...(b.admin_note ? [`ملاحظة لبيك: ${b.admin_note}`] : [])]
      await send(container, {
        to: b.email,
        subject: `Booking ${ref(b.id)} cancelled`,
        subject_ar: `أُلغي الحجز ${ref(b.id)}`,
        en: { heading: "Your booking was cancelled", lines },
        ar: { heading: "أُلغي حجزك", lines: linesAr },
      })
    })
  },

  /** The admin changed a provider's service type: approved, rejected, frozen, time limit. */
  serviceTypeChanged(container: Container, sellerId: string, typeName: string, change: { status?: string; frozen?: boolean; valid_until?: Date | null; note?: string | null }) {
    quietly(container, "service type changed", async () => {
      const until = change.valid_until ? change.valid_until.toISOString().slice(0, 10) : null
      let n: [string, string, string, string]
      if (change.frozen === true) n = [`${typeName} is frozen`, `تم تجميد ${typeName}`, "Labayak froze this service type: your services in it are off the marketplace for now.", "جمّدت لبيك هذا النوع من الخدمات: خدماتك فيه خارج السوق حالياً."]
      else if (change.frozen === false) n = [`${typeName} is active again`, `عاد ${typeName} للعمل`, "Labayak unfroze this service type.", "ألغت لبيك تجميد هذا النوع من الخدمات."]
      else if (change.status === "approved") n = [`${typeName} approved`, `تمت الموافقة على ${typeName}`, `You can now sell ${typeName} services on Labayak${until ? ` until ${until}` : ""}.`, `يمكنك الآن بيع خدمات ${typeName} على لبيك${until ? ` حتى ${until}` : ""}.`]
      else if (change.status === "rejected") n = [`${typeName} not approved`, `لم تتم الموافقة على ${typeName}`, "Labayak did not approve this service type.", "لم توافق لبيك على هذا النوع من الخدمات."]
      else if (until) n = [`${typeName} approved until ${until}`, `${typeName} معتمد حتى ${until}`, `Your approval for ${typeName} now runs until ${until}.`, `أصبحت موافقتك على ${typeName} سارية حتى ${until}.`]
      else return
      await notifyProvider(container, sellerId, {
        kind: "service_type",
        title: n[0],
        title_ar: n[1],
        body: [n[2], change.note ? `Note: ${change.note}` : ""].filter(Boolean).join(" "),
        body_ar: [n[3], change.note ? `ملاحظة: ${change.note}` : ""].filter(Boolean).join(" "),
        link: "/my-services",
      })
    })
  },

  /** The admin froze or unfroze all of a provider's services. */
  providerFrozen(container: Container, sellerId: string, frozen: boolean, reason?: string | null) {
    quietly(container, "provider frozen", () =>
      notifyProvider(container, sellerId, {
        kind: "frozen",
        title: frozen ? "Your services are frozen" : "Your services are active again",
        title_ar: frozen ? "تم تجميد خدماتك" : "عادت خدماتك للعمل",
        body: frozen ? `Labayak froze your services: they are off the marketplace for now.${reason ? ` Reason: ${reason}` : ""}` : "Labayak unfroze your services.",
        body_ar: frozen ? `جمّدت لبيك خدماتك وهي خارج السوق حالياً.${reason ? ` السبب: ${reason}` : ""}` : "ألغت لبيك تجميد خدماتك.",
        link: "/my-services",
      })
    )
  },

  /** The admin accepted or rejected a document. */
  documentReviewed(container: Container, d: { seller_id: string; title: string; status: string; admin_note?: string | null }) {
    quietly(container, "document reviewed", () =>
      notifyProvider(container, d.seller_id, {
        kind: "document",
        title: d.status === "accepted" ? `Document accepted: ${d.title}` : `Document not accepted: ${d.title}`,
        title_ar: d.status === "accepted" ? `تم قبول المستند: ${d.title}` : `لم يُقبل المستند: ${d.title}`,
        body: d.status === "accepted" ? "Labayak accepted your document." : `Labayak did not accept your document.${d.admin_note ? ` Note: ${sentence(d.admin_note)}` : ""} Please send a new one.`,
        body_ar: d.status === "accepted" ? "قبلت لبيك مستندك." : `لم تقبل لبيك مستندك.${d.admin_note ? ` ملاحظة: ${sentence(d.admin_note)}` : ""} يرجى إرسال مستند جديد.`,
        link: "/my-services",
      })
    )
  },

  /** An approval runs out soon (sent once per approval end date). */
  approvalExpiring(container: Container, sellerId: string, linkId: string, typeName: string, validUntil: Date, days: number) {
    const until = validUntil.toISOString().slice(0, 10)
    return notifyProvider(container, sellerId, {
      kind: "expiring",
      title: `${typeName}: approval ends in ${days} day(s)`,
      title_ar: `${typeName}: تنتهي الموافقة خلال ${days} يوم`,
      body: `Your approval for ${typeName} ends on ${until}. Send your updated licence or documents so Labayak can renew it; after that date these services leave the marketplace.`,
      body_ar: `تنتهي موافقتك على ${typeName} في ${until}. أرسل الترخيص أو المستندات المحدثة لتجديدها، وبعد هذا التاريخ تخرج هذه الخدمات من السوق.`,
      link: "/my-services",
      dedupe_key: `expiring:${linkId}:${until}`,
    })
  },

  /** A provider invited someone to its team (Settings → Users). */
  memberInvited(container: Container, invite: { email: string; token: string; seller_name?: string | null }) {
    quietly(container, "member invited", () => {
      const url = `${urls().provider}/invite?token=${encodeURIComponent(invite.token)}`
      const who = invite.seller_name ?? "a provider"
      return send(container, {
        to: invite.email,
        subject: `You're invited to join ${who} on Labayak`,
        subject_ar: "دعوة للانضمام إلى لبيك",
        en: { heading: "You're invited", lines: [`${who} invited you to their team in the Labayak provider panel.`, "The link is personal and expires; ask for a new invitation if it has."], button: { url, label: "Accept the invitation" } },
        ar: { heading: "لديك دعوة", lines: [`دعاك ${who} للانضمام إلى فريقه في لوحة مقدمي الخدمة في لبيك.`, "الرابط خاص بك وله مدة صلاحية؛ اطلب دعوة جديدة إذا انتهت."], button: { url, label: "قبول الدعوة" } },
      })
    })
  },

  /** The admin created an agency login. The password is never emailed. */
  agencyCreated(container: Container, a: { email: string; company_name: string }) {
    quietly(container, "agency created", () => {
      const url = `${urls().agents}/login`
      return send(container, {
        to: a.email,
        subject: "Your Labayak agency account is ready",
        subject_ar: "حساب وكالتك في لبيك جاهز",
        en: { heading: `Welcome, ${a.company_name}`, lines: [`Your agency account on the Labayak agents portal is ready. Sign in with this email address (${a.email}) and the password Labayak gave you.`], button: { url, label: "Sign in" } },
        ar: { heading: `مرحباً، ${a.company_name}`, lines: [`حساب وكالتك في بوابة وكلاء لبيك جاهز. سجّل الدخول بهذا البريد (${a.email}) وكلمة المرور التي زودتك بها لبيك.`], button: { url, label: "تسجيل الدخول" } },
      })
    })
  },
}
