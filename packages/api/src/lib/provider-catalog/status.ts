/**
 * Whether a provider's approval for a service type currently lets them sell.
 *
 *   requested / rejected  the admin's decision
 *   frozen                approved, but an admin has frozen it
 *   expired               approved, but past its "valid until" date
 *   approved              selling
 */
export type ApprovalState = "requested" | "rejected" | "frozen" | "expired" | "approved"

type Approval = { status: string; frozen?: boolean | null; valid_until?: Date | string | null }

export function approvalState(a: Approval | null | undefined, now = new Date()): ApprovalState | null {
  if (!a) return null
  if (a.status !== "approved") return a.status as ApprovalState
  if (a.frozen) return "frozen"
  if (a.valid_until && new Date(a.valid_until).getTime() < now.getTime()) return "expired"
  return "approved"
}

/** Days until the approval runs out (negative once expired); null if no limit. */
export function daysLeft(a: Approval | null | undefined, now = new Date()): number | null {
  if (!a?.valid_until) return null
  return Math.ceil((new Date(a.valid_until).getTime() - now.getTime()) / 86_400_000)
}

/** A "valid until" day counts through the end of that day (Riyadh time). */
export function endOfDay(date: Date | string): Date {
  const d = new Date(date)
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 20, 59, 59))
  return day
}
