import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Table, Tabs, Text, toast } from "@medusajs/ui"
import { ShoppingBag } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Packages",
  icon: ShoppingBag,
  rank: 1,
}

type Pkg = {
  id: string
  title: string | null
  agency_name: string | null
  lead_provider_name: string | null
  origin_country: string | null
  origin_city: string | null
  departure_date: string | null
  return_date: string | null
  price_per_person: number | null
  cost_reference: number
  seats_total: number
  seats_sold: number
  items: { id: string }[]
  status: "draft" | "submitted" | "accepted" | "rejected" | "published" | "unpublished" | "closed"
  cost_per_seat: number | null
  featured: boolean
}

const color = { draft: "grey", submitted: "grey", accepted: "grey", rejected: "grey", published: "green", unpublished: "orange", closed: "grey" } as const
const label = { draft: "Being built", submitted: "Old: with provider", accepted: "Old: accepted", rejected: "Old: sent back", published: "Live", unpublished: "Off the site", closed: "Bought only / closed" } as const
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")

function Row({ p }: { p: Pkg }) {
  const qc = useQueryClient()
  const act = useMutation({
    mutationFn: (action: string) => adminApi(`/admin/packages/${p.id}`, { method: "POST", body: { action } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-packages"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{p.title}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">Agency {p.agency_name ?? "—"}{p.cost_per_seat != null ? ` · cost per seat ${formatSar(p.cost_per_seat)}` : ""}</Text>
          <Text size="xsmall" className="text-ui-fg-muted">
            From {[p.origin_city, (p.origin_country ?? "").toUpperCase()].filter(Boolean).join(", ")} · {day(p.departure_date)} → {day(p.return_date)} · {p.items.length} items
          </Text>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{p.price_per_person == null ? "—" : formatSar(p.price_per_person)}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">cost ref. {formatSar(p.cost_reference)}</Text>
        </div>
      </Table.Cell>
      <Table.Cell><Text size="small" className="py-2">{p.seats_sold} / {p.seats_total}</Text></Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={color[p.status]} size="2xsmall">{label[p.status]}</Badge>
          {p.featured ? <Badge color="purple" size="2xsmall">Featured</Badge> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-wrap justify-end gap-2 py-2">
          {p.status === "published" ? (
            <>
              <Button size="small" variant="secondary" onClick={() => act.mutate(p.featured ? "unfeature" : "feature")}>{p.featured ? "Stop featuring" : "Feature"}</Button>
              <Button size="small" variant="secondary" onClick={() => act.mutate("unpublish")}>Take off the site</Button>
            </>
          ) : null}
          {p.status === "unpublished" && p.cost_per_seat != null ? <Button size="small" onClick={() => act.mutate("publish")}>Put back on the site</Button> : null}
          {p.status !== "closed" ? (
            <Button size="small" variant="transparent" className="text-ui-fg-error" onClick={() => { if (window.confirm(`Close "${p.title}"? It can't be reopened.`)) act.mutate("close") }}>
              Close
            </Button>
          ) : null}
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function AdminPackagesPage() {
  const [tab, setTab] = useState("published")
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-packages", tab],
    queryFn: () => adminApi<{ packages: Pkg[] }>(`/admin/packages${tab === "all" ? "" : `?status=${tab}`}`),
  })
  const rows = data?.packages ?? []
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Packages</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Agencies build packages from the departments' services and publish them to the customer site at their own price. As super
          admin you can feature, take down or close any package.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="published">Live</Tabs.Trigger>
            <Tabs.Trigger value="unpublished">Off the site</Tabs.Trigger>
            <Tabs.Trigger value="draft">Being built</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : rows.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">No packages here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Package</Table.HeaderCell>
              <Table.HeaderCell>Price per person</Table.HeaderCell>
              <Table.HeaderCell>Seats booked</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>{rows.map((p) => <Row key={p.id} p={p} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
