import { LogoMark } from "./LogoMark"

/**
 * Labayak logo: the gold mark (public/labayak-mark.png, turning slowly on
 * scroll) next to the gold Arabic wordmark لبَّيك (public/labayak-wordmark.png).
 * Both are gold on transparent, so they read on the light and dark themes.
 */
export function LabayakLogo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 sm:gap-2.5 ${className ?? ""}`} dir="ltr" role="img" aria-label="Labayak">
      <LogoMark />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/labayak-wordmark.png" alt="" width={94} height={30} className="h-6 w-auto sm:h-[30px]" decoding="async" data-testid="logo-wordmark" />
    </span>
  )
}
