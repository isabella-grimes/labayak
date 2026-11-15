import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Select, Table, Tabs, Text, toast } from "@medusajs/ui"
import { ReceiptPercent } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Service Listings",
  icon: ReceiptPercent,
  rank: 5,
}

const UNIT: Record<string, string> = {
  per_person: "per person", per_group: "per group", per_vehicle: "per vehicle", per_trip: "per trip",
  per_day: "per day", per_night: "per night", per_meal: "per meal",
}

type Listing = {
  id: string
  title: string
  title_ar: string | null
  details: Record<string, unknown>
  fee: number | null
  pricing_unit: string
  status: "pending" | "approved" | "rejected"
  is_active: boolean
  managed: boolean
  frozen: boolean
  frozen_reason: string | null
  admin_note: string | null
  service_type: { id: string; name: string; handle: string } | null
  provider: { name: string | null; managed: boolean; status?: string }
}

type ServiceType = { id: string; name: string }

const statusColor = { pending: "orange", approved: "green", rejected: "red" } as const

function detailsText(d: Record<string, unknown>) {
  return Object.entries(d ?? {})
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v).replace(/_/g, " ")}`)
    .join(" · ")
}

/** Inline fee editor for Labayak-managed services (e.g. Nusuk visa companies). */
function FeeCell({ l }: { l: Listing }) {
  const qc = useQueryClient()
  const [value, setValue] = useState(l.fee == null ? "" : String(l.fee))
  const save = useMutation({
    mutationFn: () => adminApi(`/admin/service-listings/${l.id}`, { method: "POST", body: { fee: value === "" ? null : Number(value) } }),
    onSuccess: () => {
      toast.success("Fee saved")
      qc.invalidateQueries({ queryKey: ["admin-service-listings"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  if (!l.managed) {
    return (
      <div className="text-end">
        {l.fee == null ? "—" : formatSar(l.fee)}
        <Text size="xsmall" className="text-ui-fg-subtle">{UNIT[l.pricing_unit] ?? l.pricing_unit}</Text>
      </div>
    )
  }
  const dirty = value !== (l.fee == null ? "" : String(l.fee))
  return (
    <div className="flex items-center justify-end gap-2">
      <Input size="small" type="number" min={0} step="0.01" className="w-28" placeholder="Set fee" value={value} onChange={(e) => setValue(e.target.value)} />
      <Button size="small" variant="secondary" disabled={!dirty} isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
    </div>
  )
}

function ReviewCell({ l }: { l: Listing }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const update = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi(`/admin/service-listings/${l.id}`, { method: "POST", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-service-listings"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <div className="flex flex-col items-end gap-2 py-2">
      <div className="flex gap-2">
        {l.status !== "approved" ? (
          <Button size="small" onClick={() => update.mutate({ status: "approved", admin_note: null })}>Approve</Button>
        ) : null}
        {l.status !== "rejected" ? (
          <Button size="small" variant="secondary" onClick={() => update.mutate({ status: "rejected", admin_note: note || null })}>Reject</Button>
        ) : null}
        <Button
          size="small"
          variant="transparent"
          onClick={() => update.mutate(l.frozen ? { frozen: false } : { frozen: true, frozen_reason: note || null })}
        >
          {l.frozen ? "Unfreeze" : "Freeze"}
        </Button>
      </div>
      {l.status === "pending" || !l.frozen ? (
        <Input size="small" className="w-56" placeholder="Reason if you reject or freeze" value={note} onChange={(e) => setNote(e.target.value)} />
      ) : null}
    </div>
  )
}

/** Labayak-handled services: take one off both sites, or put it back. */
function ManagedFreeze({ l }: { l: Listing }) {
  const qc = useQueryClient()
  const update = useMutation({
    mutationFn: () => adminApi(`/admin/service-listings/${l.id}`, { method: "POST", body: { frozen: !l.frozen } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-service-listings"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <div className="flex justify-end py-2">
      <Button size="small" variant="transparent" isLoading={update.isPending} onClick={() => update.mutate()}>
        {l.frozen ? "Unfreeze" : "Freeze"}
      </Button>
    </div>
  )
}

export default function ServiceListingsPage() {
  const [tab, setTab] = useState("pending")
  const [typeId, setTypeId] = useState("all")
  const [search, setSearch] = useState("")

  const { data: typesData } = useQuery({
    queryKey: ["admin-service-types"],
    queryFn: () => adminApi<{ service_types: ServiceType[] }>("/admin/service-types"),
  })
  const params = new URLSearchParams({ limit: "500" })
  if (tab === "pending") params.set("status", "pending")
  if (tab === "providers") params.set("managed", "false")
  if (tab === "managed") params.set("managed", "true")
  if (typeId !== "all") params.set("service_type_id", typeId)

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-service-listings", params.toString()],
    queryFn: () => adminApi<{ listings: Listing[]; count: number }>(`/admin/service-listings?${params}`),
  })
  const q = search.trim().toLowerCase()
  const listings = (data?.listings ?? []).filter(
    (l) => !q || l.title.toLowerCase().includes(q) || (l.provider.name ?? "").toLowerCase().includes(q)
  )

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Service listings</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Approve providers' services and fees. Set fees for services Labayak handles itself, such as Nusuk Umrah visa companies.
        </Text>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="pending">In review</Tabs.Trigger>
            <Tabs.Trigger value="providers">From providers</Tabs.Trigger>
            <Tabs.Trigger value="managed">Handled by Labayak</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
        <div className="flex gap-2">
          <Input size="small" type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select size="small" value={typeId} onValueChange={setTypeId}>
            <Select.Trigger className="w-40"><Select.Value /></Select.Trigger>
            <Select.Content>
              <Select.Item value="all">All types</Select.Item>
              {(typesData?.service_types ?? []).map((t) => (
                <Select.Item key={t.id} value={t.id}>{t.name}</Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : listings.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">{tab === "pending" ? "Nothing waiting for review." : "No services found."}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Service</Table.HeaderCell>
              <Table.HeaderCell>Provider</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Fee (SAR)</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {listings.map((l) => (
              <Table.Row key={l.id} className="align-top">
                <Table.Cell>
                  <div className="flex max-w-md flex-col py-2">
                    <Text size="small" weight="plus">{l.title}</Text>
                    {l.title_ar ? <Text size="xsmall" className="text-ui-fg-subtle" dir="rtl">{l.title_ar}</Text> : null}
                    <Text size="xsmall" className="text-ui-fg-muted">
                      {l.service_type?.name}
                      {Object.keys(l.details ?? {}).length ? ` · ${detailsText(l.details)}` : ""}
                    </Text>
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <div className="flex flex-col py-2">
                    <Text size="small">{l.provider.name ?? "—"}</Text>
                    {l.managed ? <Text size="xsmall" className="text-ui-fg-subtle">Handled by Labayak</Text> : null}
                  </div>
                </Table.Cell>
                <Table.Cell><div className="py-2"><FeeCell l={l} /></div></Table.Cell>
                <Table.Cell>
                  <div className="flex flex-col items-start gap-1 py-2">
                    <Badge color={statusColor[l.status]} size="2xsmall">{l.status === "pending" ? "In review" : l.status}</Badge>
                    {!l.is_active ? <Badge color="grey" size="2xsmall">Paused by provider</Badge> : null}
                    {l.frozen ? <Badge color="blue" size="2xsmall">Frozen</Badge> : null}
                    {l.frozen && l.frozen_reason ? <Text size="xsmall" className="text-ui-fg-subtle">“{l.frozen_reason}”</Text> : null}
                    {l.managed && l.fee == null ? <Badge color="orange" size="2xsmall">No fee yet</Badge> : null}
                  </div>
                </Table.Cell>
                <Table.Cell>{l.managed ? <ManagedFreeze l={l} /> : <ReviewCell l={l} />}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}
