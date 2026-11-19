"use client"

import { useT } from "@/i18n/I18nProvider"

/** Opens the browser's print dialog, where "Save as PDF" downloads the invoice. */
export function PrintButton() {
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="label-md rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover print:hidden"
      data-testid="print"
    >
      {t("ag.download")}
    </button>
  )
}
