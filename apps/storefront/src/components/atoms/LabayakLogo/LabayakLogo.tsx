import { IS_AGENTS_SITE } from "@/lib/site"
/**
 * Placeholder wordmark until the final Labayak logo is supplied.
 * Inline SVG so it follows the theme: text uses the content colour, the mark
 * uses the action colour (sky blue by day, lightning lavender by night).
 */
export function LabayakLogo({ className }: { className?: string }) {
  return (
    <svg
      width="126"
      height="40"
      viewBox="0 0 126 40"
      role="img"
      aria-label="Labayak"
      className={className}
      // The wordmark is Latin: keep it left-to-right on Arabic pages too.
      direction="ltr"
      style={{ direction: "ltr" }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M10 30 L10 12 L14 8 L18 12 L18 30 Z" fill="rgb(var(--bg-action-primary))" />
      <rect x="8" y="30" width="12" height="2" rx="1" fill="rgb(var(--bg-action-primary))" />
      <text
        x="26"
        y="24"
        fontSize="17"
        fontWeight="700"
        letterSpacing="1.5"
        fill="rgb(var(--content-primary))"
        style={{ fontFamily: '"Funnel Display", Helvetica, Arial, sans-serif' }}
      >
        LABAYAK
      </text>
      <text
        x="26"
        y="35"
        fontSize="9"
        fill="rgb(var(--content-secondary))"
        style={{ fontFamily: '"IBM Plex Sans Arabic", "Funnel Display", Arial, sans-serif' }}
      >
        {IS_AGENTS_SITE ? "لبيك · Umrah B2B" : "لبيك · Umrah"}
      </text>
    </svg>
  )
}
