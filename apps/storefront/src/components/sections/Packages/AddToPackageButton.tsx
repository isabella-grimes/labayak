"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useT } from "@/i18n/I18nProvider"
import { addToPackage } from "@/lib/data/packages"

type Item = Parameters<typeof addToPackage>[0]

/** "Add to package" for agencies: on flights, hotels and provider services. */
export function AddToPackageButton({ item, className }: { item: Item; className?: string }) {
  const t = useT()
  const [pending, start] = useTransition()
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null)
  const router = useRouter()

  const add = () =>
    start(async () => {
      const r = await addToPackage(item)
      if (r.ok) {
        setState({ ok: true, text: r.data.added ? t("pk.add.added", { count: r.data.count }) : t("pk.add.already") })
        router.refresh() // the package summary beside the portal tabs updates
      }
      else setState({ ok: false, text: r.error === "auth" ? t("pk.add.signIn") : r.error })
    })

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ""}`}>
      <button
        type="button"
        onClick={add}
        disabled={pending}
        className="label-md rounded-sm border border-action px-3 py-2 font-semibold text-action hover:bg-action-secondary disabled:opacity-60"
        data-testid="add-to-package"
      >
        {pending ? t("pk.add.adding") : t("pk.add.button")}
      </button>
      {state ? (
        <span className={`label-sm ${state.ok ? "text-positive" : "text-negative"}`} role="status">
          {state.text}{" "}
          {state.ok ? (
            <LocalizedClientLink href="/agent/package?tab=package" className="underline">
              {t("pk.add.view")}
            </LocalizedClientLink>
          ) : null}
        </span>
      ) : null}
    </div>
  )
}
