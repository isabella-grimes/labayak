import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { ArrowPath } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Assign Orders",
  icon: ArrowPath,
  rank: 0,
}

type Item = { id: string; kind: string; title: string; provider_name?: string | null; suggested_seller_id: string | null }
type Work = {
  source_type: "purchase" | "booking"
  source_id: string
  title: string | null
  agency_name: string | null
  travellers: number
  departure_date: string | null
  return_date: string | null
  paid_at: string | null
  contact: string | null
  items: Item[]
}
type Dept = { id: string; name: string; type: string | null }
type DeptOrder = {
  id: string
  department_name: string | null
  package_title: string | null
  agency_name: string | null
  source_type: "purchase" | "booking"
  travellers: number
  items: { title: string }[]
  status: "assigned" | "in_progress" | "completed" | "cancelled"
  department_note: string | null
  created_at: string
}

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")
const select = "h-8 w-full rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"
const kindLabel: Record<string, string> = { flight: "Flight", hotel: "Hotel", service: "Service", custom: "Other" }
const statusColor = { assigned: "orange", in_progress: "blue", completed: "green", cancelled: "grey" } as const
const statusLabel = { assigned: "Assigned", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" } as const

function WorkCard({ w, departments }: { w: Work; departments: Dept[] }) {
  const qc = useQueryClient()
  const [choice, setChoice] = useState<Record<string, string>>(
    Object.fromEntries(w.items.map((i) => [i.id, i.suggested_seller_id ?? ""]))
  )
  const [note, setNote] = useState("")
  const assign = useMutation({
    mutationFn: () =>
      adminApi("/admin/assignments", {
        method: "POST",
        body: {
          source_type: w.source_type,
          source_id: w.source_id,
          assignments: w.items.map((i) => ({ item_id: i.id, seller_id: choice[i.id] })),
          note: note || null,
        },
      }),
    onSuccess: () => {
      toast.success("Assigned: the departments have been notified")
      qc.invalidateQueries({ queryKey: ["assignments"] })
      qc.invalidateQueries({ queryKey: ["department-orders"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const ready = w.items.length > 0 && w.items.every((i) => choice[i.id])
  return (
    <div className="flex flex-col gap-3 px-6 py-4" data-testid="work">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Text weight="plus">{w.title ?? "Package"}</Text>
            <Badge size="2xsmall" color={w.source_type === "purchase" ? "purple" : "blue"}>
              {w.source_type === "purchase" ? "Agency purchase" : "Customer booking"}
            </Badge>
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            {w.agency_name ?? "—"} · {w.travellers} travellers · {day(w.departure_date)} → {day(w.return_date)} · paid {day(w.paid_at)}
            {w.contact ? ` · ${w.contact}` : ""}
          </Text>
        </div>
      </div>
      <div className="grid gap-2">
        {w.items.map((i) => (
          <div key={i.id} className="grid items-center gap-2 md:grid-cols-[90px_1fr_280px]">
            <Badge size="2xsmall" color="grey">{kindLabel[i.kind] ?? i.kind}</Badge>
            <Text size="small">{i.title}{i.provider_name ? <span className="text-ui-fg-subtle"> · {i.provider_name}</span> : null}</Text>
            <select className={select} value={choice[i.id]} onChange={(e) => setChoice({ ...choice, [i.id]: e.target.value })} data-testid="assign-select">
              <option value="">Choose a department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        ))}
        {!w.items.length ? <Text size="small" className="text-ui-fg-error">This package has no items.</Text> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input size="small" className="w-80" placeholder="Note for the departments (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button size="small" disabled={!ready} isLoading={assign.isPending} onClick={() => assign.mutate()} data-testid="assign">
          Assign to departments
        </Button>
      </div>
    </div>
  )
}

function Progress() {
  const [status, setStatus] = useState("open")
  const { data, isLoading } = useQuery({
    queryKey: ["department-orders", status],
    queryFn: () =>
      adminApi<{ department_orders: DeptOrder[] }>(`/admin/department-orders${status === "open" ? "" : `?status=${status}`}`).then((r) =>
        status === "open" ? r.department_orders.filter((o) => o.status === "assigned" || o.status === "in_progress") : r.department_orders
      ),
  })
  return (
    <>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="open">Open</Tabs.Trigger>
            <Tabs.Trigger value="completed">Completed</Tabs.Trigger>
            <Tabs.Trigger value="cancelled">Cancelled</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : !data?.length ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Department</Table.HeaderCell>
              <Table.HeaderCell>Work</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.map((o) => (
              <Table.Row key={o.id} className="align-top">
                <Table.Cell><Text size="small" weight="plus" className="py-2">{o.department_name}</Text></Table.Cell>
                <Table.Cell>
                  <div className="flex flex-col py-2">
                    <Text size="small">{o.package_title} · {o.travellers} travellers · {o.agency_name}</Text>
                    <Text size="xsmall" className="text-ui-fg-subtle">{o.items.map((i) => i.title).join(", ")}</Text>
                    {o.department_note ? <Text size="xsmall">“{o.department_note}”</Text> : null}
                  </div>
                </Table.Cell>
                <Table.Cell><Badge size="2xsmall" color={statusColor[o.status]}>{statusLabel[o.status]}</Badge></Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </>
  )
}

/**
 * After a payment is confirmed (an agency's purchase, or a customer's
 * booking), the admin gives each item to a department. Labayak suggests the
 * department: the one that lists the service, or the flight and hotel
 * departments for GraceLink Travel flights and hotels.
 */
export default function AssignOrdersPage() {
  const [view, setView] = useState("queue")
  const { data, isLoading, error } = useQuery({
    queryKey: ["assignments"],
    queryFn: () => adminApi<{ work: Work[]; departments: Dept[] }>("/admin/assignments"),
  })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading>Assign orders</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Paid purchases and bookings wait here. Check the suggested department for each item, then assign: each department gets its
            part in its dashboard and by email.
          </Text>
        </div>
        <Tabs value={view} onValueChange={setView}>
          <Tabs.List>
            <Tabs.Trigger value="queue">To assign{data?.work.length ? ` (${data.work.length})` : ""}</Tabs.Trigger>
            <Tabs.Trigger value="progress">Department progress</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {view === "progress" ? (
        <Progress />
      ) : isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : !data!.work.length ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing to assign. Paid purchases and confirmed bookings will appear here.</Text>
      ) : (
        data!.work.map((w) => <WorkCard key={w.source_id} w={w} departments={data!.departments} />)
      )}
    </Container>
  )
}
