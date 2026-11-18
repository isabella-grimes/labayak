import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Tabs, Text, toast } from "@medusajs/ui"
import { ListCheckbox } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { vendorApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Orders",
  icon: ListCheckbox,
  rank: 0,
}

type Order = {
  id: string
  source_type: "purchase" | "booking"
  package_title: string | null
  trip_type?: "umrah" | "hajj"
  hajj_year?: number | null
  agency_name: string | null
  travellers: number
  departure_date: string | null
  return_date: string | null
  items: { id: string; kind: string; title: string; details?: Record<string, unknown> }[]
  contact: { kind: "agency" | "customer"; name?: string; phone?: string | null; email?: string | null; nationality?: string | null; group_name?: string | null; notes?: string | null } | null
  status: "assigned" | "in_progress" | "completed" | "cancelled"
  admin_note: string | null
  department_note: string | null
  created_at: string
}

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")
const color = { assigned: "orange", in_progress: "blue", completed: "green", cancelled: "grey" } as const
const label = { assigned: "New", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" } as const

function OrderCard({ o }: { o: Order }) {
  const qc = useQueryClient()
  const [note, setNote] = useState(o.department_note ?? "")
  const move = useMutation({
    mutationFn: (status: "in_progress" | "completed") =>
      vendorApi(`/vendor/department-orders/${o.id}`, { method: "POST", body: { status, note: note || null } }),
    onSuccess: (_d, status) => {
      toast.success(status === "completed" ? "Marked completed" : "Started")
      qc.invalidateQueries({ queryKey: ["department-orders"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const c = o.contact
  return (
    <div className="flex flex-col gap-3 px-6 py-4" data-testid="department-order">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge size="2xsmall" color={o.trip_type === "hajj" ? "orange" : "blue"} data-testid="order-trip">
                {o.trip_type === "hajj" ? `Hajj${o.hajj_year ? ` ${o.hajj_year}` : ""}` : "Umrah"}
              </Badge>
              <Text weight="plus">{o.package_title ?? "Package"}</Text>
            </div>
            <Badge size="2xsmall" color={color[o.status]}>{label[o.status]}</Badge>
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            {o.travellers} travellers · {day(o.departure_date)} → {day(o.return_date)} · {o.source_type === "purchase" ? "Agency group" : "Customer booking"} via{" "}
            {o.agency_name ?? "—"}
          </Text>
        </div>
        <Text size="xsmall" className="text-ui-fg-muted">Assigned {new Date(o.created_at).toLocaleString("en-GB")}</Text>
      </div>
      <ul className="flex flex-col gap-1">
        {o.items.map((i) => (
          <li key={i.id}>
            <Text size="small">• {i.title}</Text>
          </li>
        ))}
      </ul>
      {c ? (
        <Text size="small">
          <span className="text-ui-fg-subtle">Contact: </span>
          {[c.name, c.group_name && `group “${c.group_name}”`, c.nationality, c.phone, c.email].filter(Boolean).join(" · ")}
          {c.notes ? <span className="text-ui-fg-subtle"> · “{c.notes}”</span> : null}
        </Text>
      ) : null}
      {o.admin_note ? <Text size="small"><span className="text-ui-fg-subtle">Note from Labayak: </span>{o.admin_note}</Text> : null}
      {o.status === "assigned" || o.status === "in_progress" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input size="small" className="w-80" placeholder="Note for Labayak (e.g. ticket numbers, voucher no.)" value={note} onChange={(e) => setNote(e.target.value)} />
          {o.status === "assigned" ? (
            <Button size="small" variant="secondary" isLoading={move.isPending && move.variables === "in_progress"} onClick={() => move.mutate("in_progress")}>
              Start
            </Button>
          ) : null}
          <Button size="small" isLoading={move.isPending && move.variables === "completed"} onClick={() => move.mutate("completed")}>
            Mark completed
          </Button>
        </div>
      ) : o.department_note ? (
        <Text size="small" className="text-ui-fg-subtle">Your note: {o.department_note}</Text>
      ) : null}
    </div>
  )
}

/**
 * The department's work: items of paid purchases and bookings that Labayak
 * assigned to it. Start each one, then mark it completed.
 */
export default function DepartmentOrdersPage() {
  const [tab, setTab] = useState("open")
  const { data, isLoading, error } = useQuery({
    queryKey: ["department-orders"],
    queryFn: () => vendorApi<{ department_orders: Order[] }>("/vendor/department-orders"),
    refetchInterval: 60_000,
  })
  const all = data?.department_orders ?? []
  const rows = all.filter((o) => (tab === "open" ? o.status === "assigned" || o.status === "in_progress" : o.status === tab))
  const open = all.filter((o) => o.status === "assigned" || o.status === "in_progress").length
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Orders</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Work Labayak has assigned to your department after payment. Start an order when you begin, add a note (ticket or voucher
          numbers), and mark it completed when your part is done.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="open">To do{open ? ` (${open})` : ""}</Tabs.Trigger>
            <Tabs.Trigger value="completed">Completed</Tabs.Trigger>
            <Tabs.Trigger value="cancelled">Cancelled</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : !rows.length ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">{tab === "open" ? "No open orders. New orders appear here and in Notifications." : "Nothing here."}</Text>
      ) : (
        rows.map((o) => <OrderCard key={o.id} o={o} />)
      )}
    </Container>
  )
}
