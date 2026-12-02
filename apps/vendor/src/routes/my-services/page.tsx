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
import { formatSar, PRICING_UNIT_LABELS, vendorApi, type ServiceTypeField } from "../../lib/api"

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
  // approved: the team can sell it; frozen: Labayak froze the team; account: the team isn't active
  state: "approved" | "frozen" | "account"
}

type Department = { handle: string; name: string; name_ar: string | null }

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
  blocked_by: "frozen" | "department" | "account" | null
}

const listingStatus = {
  pending: { color: "orange", label: "In review" },
  approved: { color: "green", label: "Live" },
  rejected: { color: "red", label: "Rejected" },
} as const

function useProviderTypes() {
  return useQuery({
    queryKey: ["provider-service-types"],
    queryFn: () =>
      vendorApi<{
        account_status: string | null
        department: Department | null
        frozen: boolean
        frozen_reason: string | null
        service_types: ProviderType[]
      }>("/vendor/provider/service-types"),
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
          ? "Labayak activates every team. Once active you can list services and prices here."
          : "Contact the Labayak admin to reactivate your team."}
      </Text>
    </Container>
  )
}

function ServiceTypesSection({
  types,
  department,
  frozen,
  frozenReason,
}: {
  types: ProviderType[]
  department: Department | null
  frozen: boolean
  frozenReason: string | null
}) {
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Heading level="h2">{department ? `Department: ${department.name}` : "Types of services"}</Heading>
          {department?.name_ar ? <Text size="small" className="text-ui-fg-subtle" dir="rtl">{department.name_ar}</Text> : null}
        </div>
        <Text size="small" className="text-ui-fg-subtle">
          {department
            ? `Your team is in the ${department.name} department. You can list any of its service types below; no licences or approvals needed.`
            : "Labayak hasn't placed your team in a department yet. Contact the Labayak admin."}
        </Text>
        {frozen ? (
          <Text size="small" className="mt-2 text-ui-fg-error">
            Labayak has frozen your team's services: they are off the marketplace{frozenReason ? ` (${frozenReason})` : ""}. Contact Labayak to continue.
          </Text>
        ) : null}
      </div>
      {department ? <NewServiceType department={department} /> : null}
      {types.length ? (
        <div className="flex flex-wrap gap-2 px-6 py-4" data-testid="department-types">
          {types.map((t) => (
            <span key={t.id} className="flex items-center gap-2 rounded-lg border border-ui-border-base px-3 py-2">
              <Text size="small" weight="plus">{t.name}</Text>
              {t.name_ar ? <Text size="xsmall" className="text-ui-fg-muted" dir="rtl">{t.name_ar}</Text> : null}
            </span>
          ))}
        </div>
      ) : department ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">No service types in {department.name} yet. Add the first one above.</Text>
      ) : null}
    </Container>
  )
}

/** A team can add a new kind of service to its own department. */
function NewServiceType({ department }: { department: Department }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [nameAr, setNameAr] = useState("")
  const [unit, setUnit] = useState("per_person")
  const create = useMutation({
    mutationFn: () => vendorApi("/vendor/service-types", { method: "POST", body: { name, name_ar: nameAr || null, pricing_units: [unit] } }),
    onSuccess: () => {
      toast.success(`Service type added to ${department.name}. You can list services in it now.`)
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
          {canAdd ? "No services yet. Add your first one with its fee." : "You can add services once your team is active and in a department with service types."}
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
                      ) : l.blocked_by === "department" ? (
                        <Text size="xsmall" className="text-ui-fg-error">Not selling: this service type belongs to another department now</Text>
                      ) : l.blocked_by === "frozen" ? (
                        <Text size="xsmall" className="text-ui-fg-error">Not selling: Labayak has frozen your team</Text>
                      ) : l.blocked_by === "account" ? (
                        <Text size="xsmall" className="text-ui-fg-error">Not selling: your team account isn't active</Text>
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
                          if (window.confirm(`Remove "${l.title}"? Agents will no longer see it.`)) remove.mutate(l.id)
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

export default function MyServicesPage() {
  const { data, isLoading, error } = useProviderTypes()
  if (isLoading) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  if (error || !data) return <Container><Text className="text-ui-fg-error">{(error as Error)?.message ?? "Could not load"}</Text></Container>
  return (
    <div className="flex flex-col gap-3">
      <AccountBanner status={data.account_status} />
      <ServiceTypesSection types={data.service_types} department={data.department} frozen={data.frozen} frozenReason={data.frozen_reason} />
      <ListingsSection types={data.service_types} accountOpen={data.account_status === "open" && !data.frozen} />
    </div>
  )
}
