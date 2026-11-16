import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { Buildings } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { formatSar, vendorApi } from "../../lib/api"
import { COUNTRIES } from "../../lib/countries"

export const config: RouteConfig = {
  label: "My Packages",
  icon: Buildings,
  rank: 0,
}

/** Same service names as on Nusuk Umrah. */
const SERVICES: { key: string; label: string }[] = [
  { key: "visa", label: "Visa" },
  { key: "insurance", label: "Umrah insurance" },
  { key: "umrah_services", label: "Umrah services" },
  { key: "air_travel", label: "Air travel" },
  { key: "catering", label: "Catering" },
  { key: "intercity_transport", label: "Transportation between cities" },
  { key: "airport_transfer", label: "Airport transfers" },
  { key: "meet_greet", label: "Airport meet and greet" },
  { key: "sightseeing", label: "Sightseeing (ziyarat)" },
  { key: "guide", label: "Religious guide" },
]

const CATEGORIES = [
  "Luxury Makkah and Madinah",
  "Luxury Makkah",
  "Economic Makkah and Madinah",
  "Economic Makkah",
  "Comprehensive",
]

type Hotel = { city: "makkah" | "madinah"; name: string; stars: number | null }
type Item = { kind: string; title: string; service_type?: string; details?: Record<string, any> }
type Pkg = {
  id: string
  source: "agency" | "provider"
  source_url: string | null
  title: string
  title_ar: string | null
  description: string | null
  description_ar: string | null
  package_type: string | null
  price_per_person: number
  seats_total: number
  seats_sold: number
  travel_from: string | null
  travel_until: string | null
  nights_makkah: number
  nights_madinah: number
  origin_country: string | null
  origin_city: string | null
  items: Item[]
  cancellation_policy: string | null
  cancellation_policy_ar: string | null
  status: "published" | "unpublished" | "closed"
  featured: boolean
}

type Form = {
  source_url: string
  title: string
  title_ar: string
  package_type: string
  price_per_person: string
  seats_total: string
  travel_from: string
  travel_until: string
  nights_makkah: string
  nights_madinah: string
  origin_country: string
  origin_city: string
  hotels: Hotel[]
  transport: string
  services: string[]
  extras: string
  description: string
  description_ar: string
  cancellation_policy: string
  cancellation_policy_ar: string
}

const blank: Form = {
  source_url: "",
  title: "",
  title_ar: "",
  package_type: "",
  price_per_person: "",
  seats_total: "40",
  travel_from: "",
  travel_until: "",
  nights_makkah: "4",
  nights_madinah: "0",
  origin_country: "",
  origin_city: "",
  hotels: [{ city: "makkah", name: "", stars: 5 }],
  transport: "",
  services: ["visa", "umrah_services"],
  extras: "",
  description: "",
  description_ar: "",
  cancellation_policy: "",
  cancellation_policy_ar: "",
}

const day = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "")
const show = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")

function formFrom(p: Pkg): Form {
  const extrasAt = (p.description ?? "").indexOf("\n\nAvailable at extra cost: ")
  return {
    source_url: p.source_url ?? "",
    title: p.title,
    title_ar: p.title_ar ?? "",
    package_type: p.package_type ?? "",
    price_per_person: String(p.price_per_person),
    seats_total: String(p.seats_total),
    travel_from: day(p.travel_from),
    travel_until: day(p.travel_until),
    nights_makkah: String(p.nights_makkah),
    nights_madinah: String(p.nights_madinah),
    origin_country: p.origin_country ?? "",
    origin_city: p.origin_city ?? "",
    hotels: p.items
      .filter((i) => i.kind === "hotel")
      .map((i) => ({ city: i.details?.city === "madinah" ? "madinah" : "makkah", name: i.title, stars: i.details?.stars ?? null })),
    transport: p.items.find((i) => i.kind === "custom" && i.service_type === "transport" && !i.details?.service)?.title ?? "",
    services: p.items.map((i) => i.details?.service).filter(Boolean),
    extras: extrasAt >= 0 ? (p.description ?? "").slice(extrasAt + 27) : "",
    description: extrasAt >= 0 ? (p.description ?? "").slice(0, extrasAt) : p.description ?? "",
    description_ar: p.description_ar ?? "",
    cancellation_policy: p.cancellation_policy ?? "",
    cancellation_policy_ar: p.cancellation_policy_ar ?? "",
  }
}

function payload(f: Form) {
  const orNull = (v: string) => (v.trim() ? v.trim() : null)
  return {
    source_url: orNull(f.source_url),
    title: f.title.trim(),
    title_ar: orNull(f.title_ar),
    package_type: orNull(f.package_type),
    price_per_person: Number(f.price_per_person),
    seats_total: Number(f.seats_total),
    travel_from: f.travel_from,
    travel_until: f.travel_until,
    nights_makkah: Number(f.nights_makkah) || 0,
    nights_madinah: Number(f.nights_madinah) || 0,
    origin_country: orNull(f.origin_country),
    origin_city: orNull(f.origin_city),
    hotels: f.hotels.filter((h) => h.name.trim()).map((h) => ({ ...h, name: h.name.trim() })),
    transport: orNull(f.transport),
    services: f.services,
    extras: orNull(f.extras),
    description: orNull(f.description),
    description_ar: orNull(f.description_ar),
    cancellation_policy: orNull(f.cancellation_policy),
    cancellation_policy_ar: orNull(f.cancellation_policy_ar),
  }
}

const select = "h-8 w-full rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label size="small" weight="plus">{label}</Label>
      {children}
      {hint ? <Text size="xsmall" className="text-ui-fg-subtle">{hint}</Text> : null}
    </div>
  )
}

function PackageForm({ editing, onDone }: { editing: Pkg | null; onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState<Form>(editing ? formFrom(editing) : blank)
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value })
  const setHotel = (i: number, h: Partial<Hotel>) => setF({ ...f, hotels: f.hotels.map((x, j) => (j === i ? { ...x, ...h } : x)) })

  const save = useMutation({
    mutationFn: async (publish: boolean) => {
      const res = await vendorApi<{ package: Pkg }>(editing ? `/vendor/packages/${editing.id}/details` : "/vendor/packages", {
        method: "POST",
        body: payload(f),
      })
      if (publish && res.package.status !== "published") {
        await vendorApi(`/vendor/packages/${res.package.id}`, { method: "POST", body: { action: "publish" } })
      }
      return publish
    },
    onSuccess: (published) => {
      toast.success(published ? "Saved and published to the customer site" : "Saved")
      qc.invalidateQueries({ queryKey: ["vendor-packages"] })
      onDone()
    },
    onError: (e: Error) => {
      toast.error(e.message)
      qc.invalidateQueries({ queryKey: ["vendor-packages"] })
    },
  })

  const ready =
    f.title.trim().length >= 3 &&
    Number(f.price_per_person) > 0 &&
    Number(f.seats_total) > 0 &&
    f.travel_from &&
    f.travel_until &&
    f.travel_until >= f.travel_from &&
    (Number(f.nights_makkah) || 0) + (Number(f.nights_madinah) || 0) > 0

  return (
    <div className="grid gap-6 px-6 py-5" data-testid="package-form">
      <div className="grid gap-4 rounded-lg border border-dashed p-4">
        <Field
          label="Nusuk Umrah link (optional)"
          hint="The link of this package on umrah.nusuk.sa, e.g. https://umrah.nusuk.sa/available-packages/… It is kept with the package for Labayak's records; customers don't see it. Copy the details from your Nusuk page into the form below."
        >
          <Input placeholder="https://umrah.nusuk.sa/available-packages/…" value={f.source_url} onChange={set("source_url")} data-testid="nusuk-url" />
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Package name">
          <Input value={f.title} onChange={set("title")} placeholder="Noor AlHuda Package" data-testid="pkg-title" />
        </Field>
        <Field label="Package name in Arabic (optional)">
          <Input dir="rtl" value={f.title_ar} onChange={set("title_ar")} />
        </Field>
        <Field label="Category">
          <Input list="nusuk-categories" value={f.package_type} onChange={set("package_type")} placeholder="Luxury Makkah" />
          <datalist id="nusuk-categories">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price per person (SAR)" hint="Including VAT">
            <Input type="number" min={1} step="0.01" value={f.price_per_person} onChange={set("price_per_person")} data-testid="pkg-price" />
          </Field>
          <Field label="Seats">
            <Input type="number" min={1} value={f.seats_total} onChange={set("seats_total")} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Travel from">
            <Input type="date" value={f.travel_from} onChange={set("travel_from")} data-testid="pkg-from" />
          </Field>
          <Field label="Travel until" hint="Customers pick a travel date in this period">
            <Input type="date" value={f.travel_until} onChange={set("travel_until")} data-testid="pkg-until" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nights in Makkah">
            <Input type="number" min={0} value={f.nights_makkah} onChange={set("nights_makkah")} />
          </Field>
          <Field label="Nights in Madinah">
            <Input type="number" min={0} value={f.nights_madinah} onChange={set("nights_madinah")} />
          </Field>
        </div>
        <Field label="Country of residence" hint="Leave empty to offer it to customers in every country">
          <select className={select} value={f.origin_country} onChange={set("origin_country")} data-testid="pkg-country">
            <option value="">All countries</option>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="City (optional)">
          <Input value={f.origin_city} onChange={set("origin_city")} disabled={!f.origin_country} placeholder={f.origin_country ? "e.g. Lahore" : "Choose a country first"} />
        </Field>
      </div>

      <div className="grid gap-3">
        <Label size="small" weight="plus">Hotels</Label>
        {f.hotels.map((h, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[140px_1fr_120px_auto]">
            <select className={select} value={h.city} onChange={(e) => setHotel(i, { city: e.target.value as Hotel["city"] })}>
              <option value="makkah">Makkah</option>
              <option value="madinah">Madinah</option>
            </select>
            <Input value={h.name} onChange={(e) => setHotel(i, { name: e.target.value })} placeholder="Hotel name" />
            <select className={select} value={h.stars ?? ""} onChange={(e) => setHotel(i, { stars: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Stars</option>
              {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} stars</option>)}
            </select>
            <Button size="small" variant="transparent" onClick={() => setF({ ...f, hotels: f.hotels.filter((_, j) => j !== i) })}>Remove</Button>
          </div>
        ))}
        {f.hotels.length < 4 ? (
          <div>
            <Button size="small" variant="secondary" onClick={() => setF({ ...f, hotels: [...f.hotels, { city: f.hotels.some((x) => x.city === "makkah") ? "madinah" : "makkah", name: "", stars: 5 }] })}>
              Add hotel
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Transport" hint="e.g. Private car, or Bus with A/C">
          <Input value={f.transport} onChange={set("transport")} />
        </Field>
        <Field label="Available at extra cost (optional)" hint="Shown under the description">
          <Input value={f.extras} onChange={set("extras")} placeholder="e.g. Madinah hotel upgrade" />
        </Field>
      </div>

      <div className="grid gap-2">
        <Label size="small" weight="plus">Included services</Label>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <label key={s.key} className="flex items-center gap-2 text-sm text-ui-fg-base">
              <input
                type="checkbox"
                checked={f.services.includes(s.key)}
                onChange={(e) => setF({ ...f, services: e.target.checked ? [...f.services, s.key] : f.services.filter((x) => x !== s.key) })}
              />
              {s.label}
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Description">
          <Textarea rows={4} value={f.description} onChange={set("description")} />
        </Field>
        <Field label="Description in Arabic (optional)">
          <Textarea dir="rtl" rows={4} value={f.description_ar} onChange={set("description_ar")} />
        </Field>
        <Field label="Cancellation policy">
          <Textarea rows={3} value={f.cancellation_policy} onChange={set("cancellation_policy")} placeholder="When customers can cancel and what is refunded" />
        </Field>
        <Field label="Cancellation policy in Arabic (optional)">
          <Textarea dir="rtl" rows={3} value={f.cancellation_policy_ar} onChange={set("cancellation_policy_ar")} />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!ready} isLoading={save.isPending && save.variables === true} onClick={() => save.mutate(true)} data-testid="save-publish">
          Save and publish
        </Button>
        <Button variant="secondary" disabled={!ready} isLoading={save.isPending && save.variables === false} onClick={() => save.mutate(false)}>
          Save without publishing
        </Button>
        <Button variant="transparent" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

function Row({ p, onEdit }: { p: Pkg; onEdit: () => void }) {
  const qc = useQueryClient()
  const act = useMutation({
    mutationFn: (action: string) => vendorApi(`/vendor/packages/${p.id}`, { method: "POST", body: { action } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vendor-packages"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  const live = p.status === "published"
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4" data-testid="own-package">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Text weight="plus">{p.title}</Text>
          <Badge size="2xsmall" color={live ? "green" : "grey"}>{live ? "Live on customer site" : "Not published"}</Badge>
          {p.featured ? <Badge size="2xsmall" color="purple">Featured</Badge> : null}
          {p.source_url ? <Badge size="2xsmall" color="blue">From Nusuk</Badge> : null}
        </div>
        <Text size="small" className="text-ui-fg-subtle">
          {formatSar(p.price_per_person)} per person · {p.nights_makkah} nights Makkah, {p.nights_madinah} nights Madinah · travel {show(p.travel_from)} to{" "}
          {show(p.travel_until)} · {p.seats_total - p.seats_sold} of {p.seats_total} seats left ·{" "}
          {p.origin_country ? COUNTRIES.find((c) => c.code === p.origin_country)?.name ?? p.origin_country.toUpperCase() : "All countries"}
        </Text>
        {p.source_url ? (
          <a href={p.source_url} target="_blank" rel="noreferrer noopener" className="text-ui-fg-interactive text-xs hover:underline">
            View on Nusuk
          </a>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="small" variant="secondary" onClick={onEdit}>Edit</Button>
        {live ? (
          <>
            <Button size="small" variant="secondary" isLoading={act.isPending} onClick={() => act.mutate(p.featured ? "unfeature" : "feature")}>
              {p.featured ? "Unfeature" : "Feature"}
            </Button>
            <Button size="small" variant="secondary" isLoading={act.isPending} onClick={() => act.mutate("unpublish")}>Unpublish</Button>
          </>
        ) : (
          <Button size="small" isLoading={act.isPending} onClick={() => act.mutate("publish")}>Publish</Button>
        )}
      </div>
    </div>
  )
}

export default function MyPackagesPage() {
  const [editing, setEditing] = useState<Pkg | "new" | null>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ["vendor-packages"],
    queryFn: () => vendorApi<{ packages: Pkg[] }>("/vendor/packages"),
  })
  const mine = (data?.packages ?? []).filter((p) => p.source === "provider")
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading>My packages</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Packages you sell yourself, for example the ones you already sell on Nusuk Umrah. They appear on the customer site under your
            company name at your price; customers pick a travel date in your travel period, pay Labayak, and you handle their documents.
          </Text>
        </div>
        {editing === null ? (
          <Button size="small" onClick={() => setEditing("new")} data-testid="import-nusuk">Import from Nusuk</Button>
        ) : null}
      </div>
      {editing !== null ? (
        <PackageForm key={editing === "new" ? "new" : editing.id} editing={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
      ) : null}
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : mine.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">No packages yet. Use “Import from Nusuk” to add your first one.</Text>
      ) : (
        mine.map((p) => <Row key={p.id} p={p} onEdit={() => setEditing(p)} />)
      )}
    </Container>
  )
}
