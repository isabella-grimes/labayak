import { getT } from "@/i18n/server"

/** Flight and hotel search (and booking) are provided by GraceLink Travel. */
export async function GraceLinkTravel() {
  const { t } = await getT()
  return (
    <p
      className="label-sm inline-flex items-center gap-1.5 rounded-full border bg-component px-3 py-1 text-secondary"
      data-testid="gracelink-travel"
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-action" />
      {t("ag.gracelinkTravel")}
    </p>
  )
}
