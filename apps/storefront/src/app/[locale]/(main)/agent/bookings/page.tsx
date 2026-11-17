import { redirect } from "next/navigation"

/** Sales now live on the agency dashboard. */
export default function AgentBookingsPage() {
  redirect("/agent/dashboard")
}
