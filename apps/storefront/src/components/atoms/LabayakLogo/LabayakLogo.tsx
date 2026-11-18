import { IS_AGENTS_SITE } from "@/lib/site"
import { LogoMark } from "./LogoMark"

/**
 * Labayak logo: the gold mark (public/labayak-mark.png, turning slowly on
 * scroll) next to the gold Arabic wordmark لبَّيك (public/labayak-wordmark.png).
 * Both are gold on transparent, so they read on the light and dark themes.
 */
export function LabayakLogo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`} dir="ltr" role="img" aria-label="Labayak">
      <LogoMark />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/labayak-wordmark.png" alt="" width={94} height={30} className="h-[30px] w-auto" decoding="async" data-testid="logo-wordmark" />
      {IS_AGENTS_SITE ? (
        <span className="ms-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-secondary" dir="ltr">
          Agents
        </span>
      ) : null}
    </span>
  )
}
