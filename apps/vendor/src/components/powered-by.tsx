/**
 * "Powered by GraceLink" badge, pinned to the bottom of every panel screen.
 * The Mercur panels have no global footer slot, so it mounts next to the app
 * root. It ignores the pointer so it never blocks buttons underneath.
 */
export function PoweredBy() {
  return (
    <div
      aria-label="Powered by GraceLink"
      data-testid="powered-by-gracelink"
      style={{
        position: "fixed",
        insetInlineEnd: 16,
        bottom: 10,
        zIndex: 40,
        pointerEvents: "none",
        fontSize: 11,
        lineHeight: "16px",
        padding: "2px 10px",
        borderRadius: 999,
        background: "var(--bg-base, #fff)",
        color: "var(--fg-muted, #71717a)",
        border: "1px solid var(--border-base, #e4e4e7)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
      }}
    >
      Powered by <strong style={{ color: "var(--fg-base, #18181b)" }}>GraceLink</strong>
    </div>
  )
}
