import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Table,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { SquaresPlus } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { formatSar, openPrivateFile, PRICING_UNIT_LABELS, vendorApi, type ServiceTypeField } from "../../lib/api"

export const config: RouteConfig = {
  label: "My Services",
  icon: SquaresPlus,
  rank: 2,
}

type ProviderType = {
  id: string
  handle: string
  name: string
  name_ar: string | null
  description: string | null
  fields: ServiceTypeField[]
  pricing_units: string[]
  provider_status: "requested" | "approved" | "rejected" | null
  admin_note: string | null
  // approved | expired | frozen | requested | rejected, or null if not applied for
  state: "requested" | "approved" | "rejected" | "frozen" | "expired" | null
  valid_until: string | null
  days_left: number | null
  frozen_reason: string | null
}

type Listing = {
  id: string
  service_type_id: string
  title: string
  title_ar: string | null
  description: string | null
  description_ar: string | null
  details: Record<string, unknown>
  fee: number | null
  pricing_unit: string
  status: "pending" | "approved" | "rejected"
  is_active: boolean
  admin_note: string | null
  frozen: boolean
  frozen_reason: string | null
  // Why an approved service is off the marketplace, if it is.
  blocked_by: "frozen" | "expired" | null
}

const typeStatus = {
  requested: { color: "orange", label: "Waiting for review" },
  approved: { color: "green", label: "Approved" },
  rejected: { color: "red", label: "Not approved" },
  frozen: { color: "blue", label: "Frozen by Labayak" },
  expired: { color: "red", label: "Expired" },
} as const

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "")

const listingStatus = {
  pending: { color: "orange", label: "In review" },
  approved: { color: "green", label: "Live" },
  rejected: { color: "red", label: "Rejected" },
} as const

function useProviderTypes() {
  return useQuery({
    queryKey: ["provider-service-types"],
    queryFn: () =>
      vendorApi<{ account_status: string | null; service_types: ProviderType[] }>("/vendor/provider/service-types"),
  })
}

function AccountBanner({ status }: { status: string | null }) {
  if (status === "open") return null
  const pending = status === "pending_approval"
  return (
    <Container className="border-ui-tag-orange-border bg-ui-tag-orange-bg px-6 py-4">
      <Text weight="plus">{pending ? "Your account is waiting for Labayak approval" : "Your account is not active"}</Text>
      <Text size="small" className="text-ui-fg-subtle">
        {pending
          ? "Our team reviews every provider. Once approved you can list services and fees here."
          : "Contact Labayak support to reactivate your provider account."}
      </Text>
    </Container>
  )
}

function ServiceTypesSection({ types }: { types: ProviderType[] }) {
  const qc = useQueryClient()
  const apply = useMutation({
    mutationFn: (id: string) =>
      vendorApi("/vendor/provider/service-types", { method: "POST", body: { service_type_ids: [id] } }),
    onSuccess: () => {
      toast.success("Sent to Labayak for review")
      qc.invalidateQueries({ queryKey: ["provider-service-types"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Types of services</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          You can list services only in the types Labayak has approved for you.
        </Text>
      </div>
      <NewServiceType />
      <div className="grid gap-3 px-6 py-4 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((t) => {
          const s = t.state ? typeStatus[t.state] : null
          return (
            <div key={t.id} className="flex flex-col gap-2 rounded-lg border border-ui-border-base p-3">
              <div className="flex items-center justify-between gap-2">
                <Text weight="plus">
                  {t.name}
                  {t.name_ar ? <span className="text-ui-fg-muted ms-2" dir="rtl">{t.name_ar}</span> : null}
                </Text>
                {s ? <Badge color={s.color} size="2xsmall">{s.label}</Badge> : null}
              </div>
              {t.admin_note && t.provider_status === "rejected" ? (
                <Text size="xsmall" className="text-ui-fg-error">Note from Labayak: {t.admin_note}</Text>
              ) : null}
              {t.state === "approved" && t.valid_until ? (
                <Text size="xsmall" className={t.days_left !== null && t.days_left <= 30 ? "text-ui-fg-error" : "text-ui-fg-subtle"}>
                  Valid until {day(t.valid_until)}
                  {t.days_left !== null && t.days_left <= 30 ? ` — ${t.days_left} days left. Send your updated documents below to renew.` : ""}
                </Text>
              ) : null}
              {t.state === "expired" ? (
                <Text size="xsmall" className="text-ui-fg-error">
                  Your approval ran out on {day(t.valid_until)}. Your {t.name} services are off the marketplace until you send updated
                  documents below and Labayak approves again.
                </Text>
              ) : null}
              {t.state === "frozen" ? (
                <Text size="xsmall" className="text-ui-fg-error">
                  Your {t.name} services are off the marketplace{t.frozen_reason ? `: ${t.frozen_reason}` : "."} Contact Labayak to continue.
                </Text>
              ) : null}
              {t.provider_status === null || t.provider_status === "rejected" ? (
                <Button
                  size="small"
                  variant="secondary"
                  className="self-start"
                  isLoading={apply.isPending && apply.variables === t.id}
                  onClick={() => apply.mutate(t.id)}
                >
                  {t.provider_status === "rejected" ? "Apply again" : "Apply"}
                </Button>
              ) : null}
            </div>
          )
        })}
      </div>
    </Container>
  )
}

/** Providers can add a new kind of service to the catalogue. */
function NewServiceType() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [nameAr, setNameAr] = useState("")
  const [unit, setUnit] = useState("per_person")
  const create = useMutation({
    mutationFn: () => vendorApi("/vendor/service-types", { method: "POST", body: { name, name_ar: nameAr || null, pricing_units: [unit] } }),
    onSuccess: () => {
      toast.success("Service type added. You can list services in it now.")
      setName("")
      setNameAr("")
      setOpen(false)
      qc.invalidateQueries({ queryKey: ["provider-service-types"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  if (!open) {
    return (
      <div className="px-6 py-3">
        <Button size="small" variant="secondary" onClick={() => setOpen(true)}>Add a new service type</Button>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-end gap-3 px-6 py-4">
      <div className="flex flex-col gap-1"><Label>Name (English)</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Wheelchair assistance" /></div>
      <div className="flex flex-col gap-1"><Label>Name (Arabic)</Label><Input dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} /></div>
      <div className="flex flex-col gap-1">
        <Label>Charged</Label>
        <Select value={unit} onValueChange={setUnit}>
          <Select.Trigger className="w-40"><Select.Value /></Select.Trigger>
          <Select.Content>
            {Object.entries(PRICING_UNIT_LABELS).map(([u, l]) => <Select.Item key={u} value={u}>{l}</Select.Item>)}
          </Select.Content>
        </Select>
      </div>
      <Button size="small" disabled={name.trim().length < 2} isLoading={create.isPending} onClick={() => create.mutate()}>Add</Button>
      <Button size="small" variant="transparent" onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  )
}

type FormState = {
  service_type_id: string
  title: string
  title_ar: string
  description: string
  description_ar: string
  details: Record<string, string>
  fee: string
  pricing_unit: string
}

const emptyForm = (type?: ProviderType): FormState => ({
  service_type_id: type?.id ?? "",
  title: "",
  title_ar: "",
  description: "",
  description_ar: "",
  details: {},
  fee: "",
  pricing_unit: type?.pricing_units[0] ?? "per_person",
})

function ListingDrawer({
  open,
  onOpenChange,
  types,
  editing,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  types: ProviderType[]
  editing: Listing | null
}) {
  const qc = useQueryClient()
  const approvedTypes = types.filter((t) => t.state === "approved")
  const [form, setForm] = useState<FormState>(() => emptyForm(approvedTypes[0]))
  const [lastKey, setLastKey] = useState<string | null>(null)

  // Reset the form whenever the drawer opens for a different listing.
  const key = `${open}-${editing?.id ?? "new"}`
  if (key !== lastKey) {
    setLastKey(key)
    if (open) {
      setForm(
        editing
          ? {
              service_type_id: editing.service_type_id,
              title: editing.title,
              title_ar: editing.title_ar ?? "",
              description: editing.description ?? "",
              description_ar: editing.description_ar ?? "",
              details: Object.fromEntries(Object.entries(editing.details ?? {}).map(([k, v]) => [k, String(v ?? "")])),
              fee: editing.fee == null ? "" : String(editing.fee),
              pricing_unit: editing.pricing_unit,
            }
          : emptyForm(approvedTypes[0])
      )
    }
  }

  const type = types.find((t) => t.id === form.service_type_id)
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }))

  const save = useMutation({
    mutationFn: () => {
      const details = Object.fromEntries(Object.entries(form.details).filter(([, v]) => v !== ""))
      const body = {
        title: form.title,
        title_ar: form.title_ar || null,
        description: form.description || null,
        description_ar: form.description_ar || null,
        details,
        fee: Number(form.fee),
        pricing_unit: form.pricing_unit,
      }
      return editing
        ? vendorApi(`/vendor/service-listings/${editing.id}`, { method: "POST", body })
        : vendorApi("/vendor/service-listings", { method: "POST", body: { ...body, service_type_id: form.service_type_id } })
    },
    onSuccess: () => {
      toast.success(editing ? "Changes sent for review" : "Service sent for review")
      qc.invalidateQueries({ queryKey: ["service-listings"] })
      onOpenChange(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const canSave = !!type && form.title.trim().length >= 2 && Number(form.fee) > 0

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{editing ? "Edit service" : "Add a service"}</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          {!editing ? (
            <div className="flex flex-col gap-1">
              <Label>Type of service</Label>
              <Select
                value={form.service_type_id}
                onValueChange={(v) => {
                  const t = types.find((x) => x.id === v)
                  set({ service_type_id: v, details: {}, pricing_unit: t?.pricing_units[0] ?? "per_person" })
                }}
              >
                <Select.Trigger><Select.Value placeholder="Choose" /></Select.Trigger>
                <Select.Content>
                  {approvedTypes.map((t) => (
                    <Select.Item key={t.id} value={t.id}>{t.name}</Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          ) : (
            <Text size="small" className="text-ui-fg-subtle">{type?.name}</Text>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label>Title (English)</Label>
              <Input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="GMC Yukon, Jeddah airport to Makkah" />
            </div>
            <div className="flex flex-col gap-1">
              <Label>Title (Arabic)</Label>
              <Input dir="rtl" value={form.title_ar} onChange={(e) => set({ title_ar: e.target.value })} />
            </div>
          </div>

          {type?.fields?.map((f) => (
            <div key={f.key} className="flex flex-col gap-1">
              <Label>
                {f.label}
                {f.required ? <span className="text-ui-fg-error"> *</span> : null}
              </Label>
              {f.type === "select" ? (
                <Select
                  value={form.details[f.key] ?? ""}
                  onValueChange={(v) => set({ details: { ...form.details, [f.key]: v } })}
                >
                  <Select.Trigger><Select.Value placeholder="Choose" /></Select.Trigger>
                  <Select.Content>
                    {f.options?.map((o) => (
                      <Select.Item key={o.value} value={o.value}>{o.label}</Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              ) : (
                <Input
                  type={f.type === "number" ? "number" : "text"}
                  min={f.type === "number" ? 0 : undefined}
                  value={form.details[f.key] ?? ""}
                  onChange={(e) => set({ details: { ...form.details, [f.key]: e.target.value } })}
                />
              )}
            </div>
          ))}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label>Fee (SAR)</Label>
              <Input type="number" min={0} step="0.01" value={form.fee} onChange={(e) => set({ fee: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1">
              <Label>Charged</Label>
              <Select value={form.pricing_unit} onValueChange={(v) => set({ pricing_unit: v })}>
                <Select.Trigger><Select.Value /></Select.Trigger>
                <Select.Content>
                  {(type?.pricing_units ?? []).map((u) => (
                    <Select.Item key={u} value={u}>{PRICING_UNIT_LABELS[u] ?? u}</Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label>Description (English)</Label>
            <Textarea value={form.description} onChange={(e) => set({ description: e.target.value })} rows={3} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Description (Arabic)</Label>
            <Textarea dir="rtl" value={form.description_ar} onChange={(e) => set({ description_ar: e.target.value })} rows={3} />
          </div>

          <Text size="xsmall" className="text-ui-fg-subtle">
            Labayak reviews every new service and every change to a title, details or fee before agencies see it.
          </Text>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild><Button variant="secondary">Cancel</Button></Drawer.Close>
          <Button disabled={!canSave} isLoading={save.isPending} onClick={() => save.mutate()}>
            {editing ? "Save and send for review" : "Send for review"}
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

function ListingsSection({ types, accountOpen }: { types: ProviderType[]; accountOpen: boolean }) {
  const qc = useQueryClient()
  const [drawer, setDrawer] = useState<{ open: boolean; editing: Listing | null }>({ open: false, editing: null })
  const { data, isLoading } = useQuery({
    queryKey: ["service-listings"],
    queryFn: () => vendorApi<{ listings: Listing[] }>("/vendor/service-listings"),
  })
  const typeById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types])
  const canAdd = accountOpen && types.some((t) => t.state === "approved")

  const toggle = useMutation({
    mutationFn: (l: Listing) =>
      vendorApi(`/vendor/service-listings/${l.id}`, { method: "POST", body: { is_active: !l.is_active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["service-listings"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => vendorApi(`/vendor/service-listings/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Service removed")
      qc.invalidateQueries({ queryKey: ["service-listings"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const listings = data?.listings ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Services and fees</Heading>
          <Text size="small" className="text-ui-fg-subtle">What agencies can add to their Umrah packages.</Text>
        </div>
        <Button size="small" disabled={!canAdd} onClick={() => setDrawer({ open: true, editing: null })}>
          Add service
        </Button>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : listings.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">
          {canAdd ? "No services yet. Add your first one with its fee." : "You can add services once your account and a service type are approved."}
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Service</Table.HeaderCell>
              <Table.HeaderCell>Type</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Fee</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Visible</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {listings.map((l) => {
              const s = listingStatus[l.status]
              return (
                <Table.Row key={l.id}>
                  <Table.Cell>
                    <div className="flex flex-col py-1">
                      <Text size="small" weight="plus">{l.title}</Text>
                      {l.title_ar ? <Text size="xsmall" className="text-ui-fg-subtle" dir="rtl">{l.title_ar}</Text> : null}
                      {l.status === "rejected" && l.admin_note ? (
                        <Text size="xsmall" className="text-ui-fg-error">Note: {l.admin_note}</Text>
                      ) : null}
                      {l.frozen ? (
                        <Text size="xsmall" className="text-ui-fg-error">
                          Frozen by Labayak{l.frozen_reason ? `: ${l.frozen_reason}` : ""}
                        </Text>
                      ) : l.blocked_by === "expired" ? (
                        <Text size="xsmall" className="text-ui-fg-error">Not selling: your approval for this service type has run out</Text>
                      ) : l.blocked_by === "frozen" ? (
                        <Text size="xsmall" className="text-ui-fg-error">Not selling: this service type is frozen</Text>
                      ) : null}
                    </div>
                  </Table.Cell>
                  <Table.Cell>{typeById.get(l.service_type_id)?.name ?? "—"}</Table.Cell>
                  <Table.Cell className="text-end">
                    {l.fee == null ? "—" : formatSar(l.fee)}
                    <Text size="xsmall" className="text-ui-fg-subtle">{PRICING_UNIT_LABELS[l.pricing_unit] ?? l.pricing_unit}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    {l.status === "approved" && l.blocked_by ? (
                      <Badge color="red" size="2xsmall">Not selling</Badge>
                    ) : (
                      <Badge color={s.color} size="2xsmall">{s.label}</Badge>
                    )}
                  </Table.Cell>
                  <Table.Cell>
                    <Switch checked={l.is_active} onCheckedChange={() => toggle.mutate(l)} />
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end gap-2">
                      <Button size="small" variant="transparent" onClick={() => setDrawer({ open: true, editing: l })}>Edit</Button>
                      <Button
                        size="small"
                        variant="transparent"
                        className="text-ui-fg-error"
                        onClick={() => {
                          if (window.confirm(`Remove "${l.title}"? Agencies will no longer see it.`)) remove.mutate(l.id)
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      )}
      <ListingDrawer
        open={drawer.open}
        onOpenChange={(open) => setDrawer((d) => ({ ...d, open }))}
        types={types}
        editing={drawer.editing}
      />
    </Container>
  )
}

type ProviderDocument = {
  id: string
  service_type_id: string | null
  title: string
  licence_number: string | null
  expires_on: string | null
  has_file: boolean
  file_name: string | null
  note: string | null
  status: "submitted" | "accepted" | "rejected"
  admin_note: string | null
  created_at: string
}

const docStatus = {
  submitted: { color: "orange", label: "With Labayak" },
  accepted: { color: "green", label: "Accepted" },
  rejected: { color: "red", label: "Not accepted" },
} as const

const fileToBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error("Could not read the file"))
    reader.readAsDataURL(file)
  })

/** Documents and licences: send new ones (for example to renew an expired approval). */
function DocumentsSection({ types }: { types: ProviderType[] }) {
  const qc = useQueryClient()
  const mine = types.filter((t) => t.provider_status !== null)
  const needsRenewal = types.find((t) => t.state === "expired") ?? types.find((t) => t.state === "approved" && t.days_left !== null && t.days_left <= 30)
  const [form, setForm] = useState({ title: "", service_type_id: needsRenewal?.id ?? "none", licence_number: "", expires_on: "", note: "" })
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const { data } = useQuery({
    queryKey: ["provider-documents"],
    queryFn: () => vendorApi<{ documents: ProviderDocument[] }>("/vendor/provider/documents"),
  })
  const typeName = new Map(types.map((t) => [t.id, t.name]))

  const send = useMutation({
    mutationFn: async () => {
      let uploaded: { key: string; name: string } | null = null
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error("The file must be smaller than 5 MB")
        const r = await vendorApi<{ file: { key: string; name: string } }>("/vendor/provider/documents/upload", {
          method: "POST",
          body: { filename: file.name, mime_type: file.type, content: await fileToBase64(file) },
        })
        uploaded = r.file
      }
      return vendorApi("/vendor/provider/documents", {
        method: "POST",
        body: {
          title: form.title,
          service_type_id: form.service_type_id === "none" ? null : form.service_type_id,
          licence_number: form.licence_number || null,
          expires_on: form.expires_on || null,
          note: form.note || null,
          file_key: uploaded?.key ?? null,
          file_name: uploaded?.name ?? null,
        },
      })
    },
    onSuccess: () => {
      toast.success("Sent to Labayak for review")
      setForm((f) => ({ ...f, title: "", licence_number: "", expires_on: "", note: "" }))
      setFile(null)
      setFileKey((k) => k + 1)
      qc.invalidateQueries({ queryKey: ["provider-documents"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const canSend = form.title.trim().length >= 2 && (!!file || form.licence_number.trim().length > 0)
  const documents = data?.documents ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Documents and licences</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Send Labayak your licences and documents. When an approval runs out, send the updated ones here to continue selling.
        </Text>
      </div>
      <div className="grid gap-3 px-6 py-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label>Document name</Label>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Transport licence 2027" />
        </div>
        <div className="flex flex-col gap-1">
          <Label>For service type</Label>
          <Select value={form.service_type_id} onValueChange={(v) => setForm({ ...form, service_type_id: v })}>
            <Select.Trigger><Select.Value /></Select.Trigger>
            <Select.Content>
              <Select.Item value="none">General (whole account)</Select.Item>
              {mine.map((t) => (
                <Select.Item key={t.id} value={t.id}>{t.name}</Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label>Licence number</Label>
          <Input value={form.licence_number} onChange={(e) => setForm({ ...form, licence_number: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Expiry date on the document</Label>
          <Input type="date" value={form.expires_on} onChange={(e) => setForm({ ...form, expires_on: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>File (PDF, JPG or PNG, up to 5 MB)</Label>
          <input
            key={fileKey}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            className="txt-compact-small"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Note (optional)</Label>
          <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <Button size="small" disabled={!canSend} isLoading={send.isPending} onClick={() => send.mutate()}>
            Send to Labayak
          </Button>
          <Text size="xsmall" className="mt-1 text-ui-fg-subtle">Attach the file or enter the licence number.</Text>
        </div>
      </div>
      {documents.length ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Document</Table.HeaderCell>
              <Table.HeaderCell>For</Table.HeaderCell>
              <Table.HeaderCell>Sent</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {documents.map((d) => (
              <Table.Row key={d.id}>
                <Table.Cell>
                  <div className="flex flex-col py-1">
                    <Text size="small" weight="plus">{d.title}</Text>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      {[d.licence_number ? `Licence ${d.licence_number}` : null, d.expires_on ? `expires ${day(d.expires_on)}` : null].filter(Boolean).join(" · ")}
                    </Text>
                    {d.has_file ? (
                      <button
                        type="button"
                        onClick={() => openPrivateFile(`/vendor/provider/documents/${d.id}/file`).catch((e: Error) => toast.error(e.message))}
                        className="text-ui-fg-interactive txt-compact-xsmall text-start underline"
                      >
                        {d.file_name || "Open file"}
                      </button>
                    ) : null}
                    {d.status === "rejected" && d.admin_note ? <Text size="xsmall" className="text-ui-fg-error">Note from Labayak: {d.admin_note}</Text> : null}
                  </div>
                </Table.Cell>
                <Table.Cell>{d.service_type_id ? typeName.get(d.service_type_id) ?? "—" : "General"}</Table.Cell>
                <Table.Cell>{day(d.created_at)}</Table.Cell>
                <Table.Cell><Badge color={docStatus[d.status].color} size="2xsmall">{docStatus[d.status].label}</Badge></Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      ) : null}
    </Container>
  )
}

export default function MyServicesPage() {
  const { data, isLoading, error } = useProviderTypes()
  if (isLoading) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  if (error || !data) return <Container><Text className="text-ui-fg-error">{(error as Error)?.message ?? "Could not load"}</Text></Container>
  return (
    <div className="flex flex-col gap-3">
      <AccountBanner status={data.account_status} />
      <ServiceTypesSection types={data.service_types} />
      <ListingsSection types={data.service_types} accountOpen={data.account_status === "open"} />
      <DocumentsSection types={data.service_types} />
    </div>
  )
}
