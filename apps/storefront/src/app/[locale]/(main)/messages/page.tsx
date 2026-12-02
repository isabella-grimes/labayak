import { Suspense } from "react"
import { PageTitle } from "@/components/sections/AgentWorkspace/List"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { listAgentProviders } from "@/lib/data/packages"
import { notFound } from "next/navigation"
import { Messages } from "@/components/sections/Messages/Messages"
import { IS_AGENTS_SITE } from "@/lib/site"

export const metadata: Metadata = { title: "Messages" }

/** Agents site: chat with providers. */
export default function MessagesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!IS_AGENTS_SITE) notFound()
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const [{ t }, providers, { c }] = await Promise.all([getT(), listAgentProviders(), searchParams])
  return (
    <>
      {IS_AGENTS_SITE ? <PageTitle text={t("msg.title")} /> : <h1 className="heading-xl text-primary">{t("msg.title")}</h1>}
      <p className="label-md mb-6 mt-1 max-w-3xl text-secondary">{t("msg.intro")}</p>
      <Messages providers={providers} initialId={c && /^conv_[A-Za-z0-9]+$/.test(c) ? c : null} />
    </>
  )
}
