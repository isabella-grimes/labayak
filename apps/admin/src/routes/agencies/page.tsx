import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { BuildingStorefront } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Agencies",
  icon: BuildingStorefront,
  rank: 2,
}

type Agency = {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  phone: string | null
  created_at: string
  agency_status: "pending" | "approved" | "rejected"
  agency_note: string | null
}

const color = { pending: "orange", approved: "green", rejected: "red" } as const
const label = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" } as const

function AgencyRow({ a }: { a: Agency }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (status: Agency["agency_status"]) =>
      adminApi(`/admin/agencies/${a.id}`, { method: "POST", body: { status, note: note || null } }),
    onSuccess: (_d, status) => {
      toast.success(status === "approved" ? `${a.company_name ?? a.email} can now book on the agents site` : "Saved")
      setNote("")
      qc.invalidateQueries({ queryKey: ["agencies"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{a.company_name || "—"}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {[a.first_name, a.last_name].filter(Boolean).join(" ")} · {a.email}
            {a.phone ? ` · ${a.phone}` : ""}
          </Text>
          <Text size="xsmall" className="text-ui-fg-muted">Registered {new Date(a.created_at).toLocaleDateString("en-GB")}</Text>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={color[a.agency_status]} size="2xsmall">{label[a.agency_status]}</Badge>
          {a.agency_note ? <Text size="xsmall" className="text-ui-fg-subtle">“{a.agency_note}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-end gap-2 py-2">
          <div className="flex gap-2">
            {a.agency_status !== "approved" ? (
              <Button size="small" isLoading={review.isPending && review.variables === "approved"} onClick={() => review.mutate("approved")}>
                Approve
              </Button>
            ) : null}
            {a.agency_status !== "rejected" ? (
              <Button
                size="small"
                variant="secondary"
                isLoading={review.isPending && review.variables === "rejected"}
                onClick={() => review.mutate("rejected")}
              >
                {a.agency_status === "approved" ? "Suspend" : "Reject"}
              </Button>
            ) : null}
          </div>
          <Input size="small" className="w-64" placeholder="Note (shown to your team)" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function AgenciesPage() {
  const [status, setStatus] = useState("pending")
  const { data, isLoading, error } = useQuery({
    queryKey: ["agencies", status],
    queryFn: () => adminApi<{ agencies: Agency[] }>(`/admin/agencies${status === "all" ? "" : `?status=${status}`}`),
  })
  const agencies = data?.agencies ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Agencies</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Umrah agencies that registered on the agents site. Only approved agencies can book there; approval also puts them in the Agencies customer group for agency prices.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="pending">Waiting</Tabs.Trigger>
            <Tabs.Trigger value="approved">Approved</Tabs.Trigger>
            <Tabs.Trigger value="rejected">Not approved</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : agencies.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">{status === "pending" ? "No agencies waiting for approval." : "No agencies here."}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agency</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>{agencies.map((a) => <AgencyRow key={a.id} a={a} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
