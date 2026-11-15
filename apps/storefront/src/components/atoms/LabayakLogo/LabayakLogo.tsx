import { IS_AGENTS_SITE } from "@/lib/site"

/**
 * Labayak logo: the gold mark (public/labayak-mark.png) with the wordmark in
 * text, so the name follows the light and dark themes and stays sharp.
 */
export function LabayakLogo({ className }: { className?: string }) {
  return (
    // The wordmark is Latin: keep it left-to-right on Arabic pages too.
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`} dir="ltr" role="img" aria-label="Labayak">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/labayak-mark.png" alt="" width={35} height={40} className="h-10 w-auto" decoding="async" />
      <span className="flex flex-col whitespace-nowrap leading-none">
        <span className="text-[17px] font-bold tracking-[0.18em] text-primary">LABAYAK</span>
        <span
          className="mt-1 text-[10px] font-normal tracking-normal text-secondary"
          style={{ fontFamily: '"IBM Plex Sans Arabic", "Funnel Display", Arial, sans-serif' }}
        >
          {IS_AGENTS_SITE ? "لبيك · Umrah B2B" : "لبيك · Umrah"}
        </span>
      </span>
    </span>
  )
}
