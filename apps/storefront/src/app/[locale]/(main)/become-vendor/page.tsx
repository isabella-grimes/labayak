import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { listServiceTypes, vendorSignupUrl } from "@/lib/data/marketplace"
import { pick, ServiceIcon } from "@/components/sections/Marketplace/shared"

export const metadata: Metadata = {
  title: "Become a provider",
  description: "Offer your Umrah services to agencies and pilgrims on Labayak.",
}

export default function BecomeVendorPage() {
  return (
    <main className="w-full">
      <Suspense fallback={<div className="h-96" />}>
        <Content />
      </Suspense>
    </main>
  )
}

async function Content() {
  const [{ t, lang }, types] = await Promise.all([getT(), listServiceTypes()])
  const cta = (
    <a
      href={vendorSignupUrl()}
      className="label-md inline-block rounded-sm bg-action px-6 py-3 font-semibold text-action-on-primary hover:bg-action-hover"
      data-testid="vendor-register-link"
    >
      {t("mp.vendor.cta")}
    </a>
  )
  return (
    <>
      <section className="labayak-hero">
        <div className="container py-16">
          <h1 className="heading-xl max-w-2xl text-primary">{t("mp.vendor.title")}</h1>
          <p className="text-lg mb-6 mt-3 max-w-2xl text-secondary">{t("mp.vendor.intro")}</p>
          {cta}
        </div>
      </section>
      <div className="container space-y-12 py-12">
        <section className="grid gap-3 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="rounded-sm border bg-component p-6">
              <h2 className="heading-sm text-primary">{t(`mp.vendor.b${n}Title`)}</h2>
              <p className="label-md mt-1 text-secondary">{t(`mp.vendor.b${n}Text`)}</p>
            </div>
          ))}
        </section>
        {types.length ? (
          <section>
            <h2 className="heading-md mb-4 text-primary">{t("mp.vendor.typesTitle")}</h2>
            <ul className="flex flex-wrap gap-2">
              {types.map((x) => (
                <li key={x.id} className="label-md flex items-center gap-2 rounded-full border bg-component px-4 py-2 text-primary">
                  <span className="text-action">
                    <ServiceIcon handle={x.handle} size={18} />
                  </span>
                  {pick(lang, x.name, x.name_ar)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section>
          <h2 className="heading-md mb-4 text-primary">{t("mp.vendor.stepsTitle")}</h2>
          <ol className="mb-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="label-md flex items-start gap-3 text-primary">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-action label-sm font-semibold text-action-on-primary">
                  {n}
                </span>
                {t(`mp.vendor.step${n}`)}
              </li>
            ))}
          </ol>
          {cta}
        </section>
      </div>
    </>
  )
}
