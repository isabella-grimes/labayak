"use client"

import { useRouter } from "next/navigation"
import { useLocale } from "@/components/providers/Locale/LocaleProvider"

/** Rows-per-page picker for the workspace lists. */
export function PerPage({ value, options, hrefs, label }: { value: number; options: number[]; hrefs: string[]; label: string }) {
  const router = useRouter()
  const locale = useLocale()
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => router.push(`/${locale}${hrefs[options.indexOf(Number(e.target.value))]}`)}
        className="h-8 rounded-lg border bg-component px-2 text-[13px] text-primary"
        data-testid="per-page"
      >
        {options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}
