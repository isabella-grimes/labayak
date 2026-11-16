import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Tabs, Text, toast } from "@medusajs/ui"
import { ShoppingBag } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { formatSar, vendorApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Package Requests",
  icon: ShoppingBag,
  rank: 1,
}

type Item = { id: string; kind: string; title: string; provider_name?: string | null; unit_cost: number; pricing_unit?: string }
type Pkg = {
  id: string
  title: string | null
  agency_name: string | null
  origin_country: string | null
  origin_city: string | null
  departure_date: string | null
  return_date: string | null
  nights_makkah: number
  nights_madinah: number
  price_per_person: number | null
  seats_total: number
  seats_sold: number
  items: Item[]
  cost_reference: number
  status: "submitted" | "accepted" | "rejected" | "published" | "unpublished" | "closed"
  featured: boolean
  provider_note: string | null
  description: string | null
  source?: "agency" | "provider"
}

const color = { submitted: "orange", accepted: "blue", rejected: "red", published: "green", unpublished: "grey", closed: "grey" } as const
const label = { submitted: "New request", accepted: "Accepted", rejected: "Sent back", published: "Live on customer site", unpublished: "Off the site", closed: "Closed" } as const
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")

function PackageCard({ p }: { p: Pkg }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const act = useMutation({
    mutationFn: (action: string) => vendorApi(`/vendor/packages/${p.id}`, { method: "POST", body: { action, note: note || null } }),
    onSuccess: (_d, action) => {
      toast.success(action === "publish" ? "Published to the customer site" : "Saved")
      setNote("")
      qc.invalidateQueries({ queryKey: ["vendor-packages"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const busy = act.isPending

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
        <div>
          <Heading level="h2">{p.title}</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            From agency {p.agency_name ?? "—"} · travellers from {[p.origin_city, (p.origin_country ?? "").toUpperCase()].filter(Boolean).join(", ")}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {day(p.departure_date)} → {day(p.return_date)} · {p.nights_makkah} nights Makkah, {p.nights_madinah} nights Madinah
          </Text>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-1">
            {p.featured ? <Badge color="purple" size="2xsmall">Featured</Badge> : null}
            <Badge color={color[p.status]} size="2xsmall">{label[p.status]}</Badge>
          </div>
          <Text weight="plus">{p.price_per_person == null ? "—" : formatSar(p.price_per_person)} per person</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{p.seats_sold} of {p.seats_total} seats booked</Text>
        </div>
      </div>
      <div className="px-6 py-4">
        {p.description ? <Text size="small" className="mb-3">{p.description}</Text> : null}
        <Text size="small" weight="plus" className="mb-1">Included</Text>
        <ul className="flex flex-col gap-1">
          {p.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4">
              <Text size="small">
                <span className="text-ui-fg-muted uppercase">{i.kind}</span> · {i.title}
                {i.provider_name ? <span className="text-ui-fg-subtle"> · {i.provider_name}</span> : null}
              </Text>
              <Text size="small" className="text-ui-fg-subtle whitespace-nowrap">{formatSar(i.unit_cost)}{i.pricing_unit ? ` ${i.pricing_unit.replace("_", " ")}` : ""}</Text>
            </li>
          ))}
        </ul>
        <Text size="xsmall" className="mt-2 text-ui-fg-subtle">
          Cost reference {formatSar(p.cost_reference)} (listed fees and search prices, per unit). Flights and hotels are booked after customers pay.
        </Text>
        {p.status === "rejected" && p.provider_note ? <Text size="small" className="mt-2 text-ui-fg-error">Your note to the agency: “{p.provider_note}”</Text> : null}
      </div>
      {p.status !== "closed" && p.status !== "rejected" ? (
        <div className="flex flex-wrap items-center gap-2 px-6 py-4">
          {p.status === "submitted" ? <Button size="small" variant="secondary" disabled={busy} onClick={() => act.mutate("accept")}>Accept</Button> : null}
          {["submitted", "accepted", "unpublished"].includes(p.status) ? (
            <Button size="small" disabled={busy} onClick={() => act.mutate("publish")}>
              {p.status === "submitted" ? "Accept and publish" : "Publish to customer site"}
            </Button>
          ) : null}
          {p.status === "published" ? (
            <>
              <Button size="small" variant="secondary" disabled={busy} onClick={() => act.mutate(p.featured ? "unfeature" : "feature")}>
                {p.featured ? "Stop featuring" : "Feature"}
              </Button>
              <Button size="small" variant="secondary" disabled={busy} onClick={() => act.mutate("unpublish")}>Take off the site</Button>
            </>
          ) : null}
          {["submitted", "accepted"].includes(p.status) ? (
            <>
              <Input size="small" className="w-72" placeholder="What should the agency change?" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="small" variant="transparent" className="text-ui-fg-error" disabled={busy || !note.trim()} onClick={() => act.mutate("reject")}>
                Send back
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </Container>
  )
}

export default function PackageRequestsPage() {
  const [tab, setTab] = useState("submitted")
  const { data, isLoading, error } = useQuery({
    queryKey: ["vendor-packages"],
    queryFn: () => vendorApi<{ packages: Pkg[] }>("/vendor/packages"),
  })
  // Your own packages are on the My Packages page.
  const all = (data?.packages ?? []).filter((p) => p.source !== "provider")
  const groups: Record<string, Pkg["status"][]> = { submitted: ["submitted"], accepted: ["accepted", "unpublished"], published: ["published"], other: ["rejected", "closed"] }
  const list = all.filter((p) => groups[tab].includes(p.status))

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading>Package requests</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Packages that agencies built and sent to you. Check each one, then publish it to the Labayak customer site, where customers can
            book it. Featured packages are shown first.
          </Text>
        </div>
        <div className="px-6 py-3">
          <Tabs value={tab} onValueChange={setTab}>
            <Tabs.List>
              <Tabs.Trigger value="submitted">New ({all.filter((p) => p.status === "submitted").length})</Tabs.Trigger>
              <Tabs.Trigger value="accepted">Accepted</Tabs.Trigger>
              <Tabs.Trigger value="published">Live</Tabs.Trigger>
              <Tabs.Trigger value="other">Sent back or closed</Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>
      </Container>
      {isLoading ? (
        <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
      ) : error ? (
        <Container><Text className="text-ui-fg-error">{(error as Error).message}</Text></Container>
      ) : list.length === 0 ? (
        <Container><Text className="text-ui-fg-subtle">Nothing here.</Text></Container>
      ) : (
        list.map((p) => <PackageCard key={p.id} p={p} />)
      )}
    </div>
  )
}
