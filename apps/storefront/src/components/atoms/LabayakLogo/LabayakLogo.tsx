import { LogoMark } from "./LogoMark"

/**
 * Labayak logo: the gold Kaaba mark on the left (public/labayak-mark.png,
 * the only part that turns, slowly, on scroll) and the titles on the right,
 * لبيك over LABAYAK (public/labayak-wordmark.png), which stay still. Both
 * are gold on transparent, so they read on the light and dark themes.
 */
export function LabayakLogo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 sm:gap-2.5 ${className ?? ""}`} dir="ltr" role="img" aria-label="Labayak">
      <LogoMark />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/labayak-wordmark.png" alt="" width={88} height={40} className="h-8 w-auto sm:h-10" decoding="async" data-testid="logo-wordmark" />
    </span>
  )
}
