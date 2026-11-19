import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getAgentDashboard, getAgentPackage, getDraftPackage } from "@/lib/data/packages"
import { PackageBuilder } from "@/components/sections/Packages/PackageBuilder"

export const metadata: Metadata = { title: "Build a package" }

type Search = Promise<{ id?: string }>

export default function PackageBuilderPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { id } = await searchParams
  const [{ t }, pkg, dash] = await Promise.all([getT(), id ? getAgentPackage(id) : getDraftPackage(), getAgentDashboard()])
  const editable = pkg && ["draft", "unpublished", "rejected", "submitted", "accepted"].includes(pkg.status)
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="heading-xl text-primary">{t(id ? "pk.builder.editTitle" : "pk.builder.title")}</h1>
          <p className="label-md mt-1 max-w-3xl text-secondary">{t("pk.builder.intro")}</p>
        </div>
        <LocalizedClientLink href="/agent/packages" className="label-md font-semibold text-action underline">{t("pk.nav.myPackages")}</LocalizedClientLink>
      </div>
      {editable ? (
        <PackageBuilder key={`${pkg.id}-${pkg.items.length}`} pkg={pkg} walletBalance={dash.ok ? dash.data.wallet_balance : 0} />
      ) : (
        <div className="rounded-sm border p-8">
          <p className="label-md mb-4 text-secondary">{t("pk.builder.empty")}</p>
          <div className="flex flex-wrap gap-2">
            {[["/flights", "pk.builder.addFlights"], ["/hotels", "pk.builder.addHotels"], ["/marketplace", "pk.builder.addServices"]].map(([href, key]) => (
              <LocalizedClientLink key={href} href={href} className="label-md rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">
                {t(key)}
              </LocalizedClientLink>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
