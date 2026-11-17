import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { BellAlert } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { vendorApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Notifications",
  icon: BellAlert,
  rank: 0,
}

type Notification = {
  id: string
  kind: string
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

const when = (d: string) => {
  const mins = Math.round((Date.now() - new Date(d).getTime()) / 60_000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} min ago`
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`
  return new Date(d).toLocaleDateString("en-GB")
}

/**
 * Everything Labayak tells this provider: new package requests, paid and
 * handed-over bookings, approvals, freezes, documents and expiry reminders.
 * Each one is also emailed to the provider's address.
 */
export default function NotificationsPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data, isLoading, error } = useQuery({
    queryKey: ["vendor-notifications"],
    queryFn: () => vendorApi<{ notifications: Notification[]; unread: number }>("/vendor/notifications"),
    refetchInterval: 60_000,
  })
  const read = useMutation({
    mutationFn: (ids?: string[]) => vendorApi("/vendor/notifications/read", { method: "POST", body: ids ? { ids } : {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vendor-notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  const open = (n: Notification) => {
    if (!n.read_at) read.mutate([n.id])
    if (n.link) navigate(n.link)
  }
  const list = data?.notifications ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <div className="flex items-center gap-2">
            <Heading>Notifications</Heading>
            {data?.unread ? <Badge size="2xsmall" color="blue">{data.unread} new</Badge> : null}
          </div>
          <Text size="small" className="text-ui-fg-subtle">Package requests, bookings, approvals and reminders. Each one is also sent to your email.</Text>
        </div>
        {data?.unread ? (
          <Button size="small" variant="secondary" isLoading={read.isPending} onClick={() => read.mutate(undefined)}>
            Mark all as read
          </Button>
        ) : null}
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : list.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing yet. New package requests and bookings will show up here.</Text>
      ) : (
        list.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => open(n)}
            className="flex w-full items-start gap-3 px-6 py-4 text-start hover:bg-ui-bg-base-hover"
            data-testid="notification"
          >
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-ui-fg-interactive"}`} aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Text size="small" weight={n.read_at ? "regular" : "plus"}>{n.title}</Text>
              {n.body ? <Text size="small" className="text-ui-fg-subtle">{n.body}</Text> : null}
              <Text size="xsmall" className="text-ui-fg-muted">{when(n.created_at)}{n.read_at ? "" : " · new"}</Text>
            </span>
          </button>
        ))
      )}
    </Container>
  )
}
