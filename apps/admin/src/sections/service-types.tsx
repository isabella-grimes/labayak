import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Checkbox, Container, Drawer, Heading, Input, Label, Switch, Table, Text, Textarea, toast } from "@medusajs/ui"
import { adminApi } from "../lib/api"

const UNITS = ["per_person", "per_group", "per_vehicle", "per_trip", "per_day", "per_night", "per_meal"]

type Field = {
  key: string
  label: string
  label_ar?: string
  type: "text" | "number" | "select"
  options?: { value: string; label: string; label_ar?: string }[]
  required?: boolean
}

type ServiceType = {
  id: string
  handle: string
  name: string
  name_ar: string | null
  description: string | null
  description_ar: string | null
  fields: Field[]
  pricing_units: string[]
  is_active: boolean
  rank: number
  department: string | null
}

type Dept = { handle: string; name: string; is_active: boolean }

const useDepartments = () =>
  useQuery({
    queryKey: ["departments"],
    queryFn: () => adminApi<{ departments: Dept[] }>("/admin/departments"),
    select: (d) => d.departments,
  })

type FormState = Omit<ServiceType, "id" | "name_ar" | "description" | "description_ar" | "department"> & {
  department: string
  name_ar: string
  description: string
  description_ar: string
}

const blank: FormState = {
  handle: "", name: "", name_ar: "", description: "", description_ar: "",
  fields: [], pricing_units: ["per_person"], is_active: true, rank: 100, department: "",
}

const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")

function FieldEditor({ fields, onChange }: { fields: Field[]; onChange: (f: Field[]) => void }) {
  const update = (i: number, patch: Partial<Field>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  return (
    <div className="flex flex-col gap-3">
      {fields.map((f, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-lg border border-ui-border-base p-3">
          <div className="grid grid-cols-2 gap-2">
            <Input size="small" placeholder="Label (English)" value={f.label} onChange={(e) => update(i, { label: e.target.value, key: f.key || slug(e.target.value) })} />
            <Input size="small" dir="rtl" placeholder="Label (Arabic)" value={f.label_ar ?? ""} onChange={(e) => update(i, { label_ar: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="rounded-md border border-ui-border-base bg-ui-bg-field px-2 py-1 text-sm"
              value={f.type}
              onChange={(e) => update(i, { type: e.target.value as Field["type"], options: e.target.value === "select" ? f.options ?? [] : undefined })}
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="select">Choice</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={!!f.required} onCheckedChange={(c) => update(i, { required: c === true })} /> Required
            </label>
            <Text size="xsmall" className="text-ui-fg-muted">key: {f.key || "—"}</Text>
            <Button size="small" variant="transparent" className="ms-auto text-ui-fg-error" onClick={() => onChange(fields.filter((_, j) => j !== i))}>Remove</Button>
          </div>
          {f.type === "select" ? (
            <Input
              size="small"
              placeholder="Choices, comma separated (e.g. Sedan, SUV, Bus)"
              defaultValue={(f.options ?? []).map((o) => o.label).join(", ")}
              onBlur={(e) =>
                update(i, {
                  options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean).map((label) => {
                    const prev = f.options?.find((o) => o.label === label)
                    return prev ?? { value: slug(label), label }
                  }),
                })
              }
            />
          ) : null}
        </div>
      ))}
      <Button size="small" variant="secondary" className="self-start" onClick={() => onChange([...fields, { key: "", label: "", type: "text" }])}>
        Add detail field
      </Button>
    </div>
  )
}

function TypeDrawer({ open, onOpenChange, editing }: { open: boolean; onOpenChange: (o: boolean) => void; editing: ServiceType | null }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormState>(blank)
  const [lastKey, setLastKey] = useState("")
  const key = `${open}-${editing?.id ?? "new"}`
  if (key !== lastKey) {
    setLastKey(key)
    if (open) {
      setForm(editing ? {
        ...editing,
        name_ar: editing.name_ar ?? "",
        description: editing.description ?? "",
        description_ar: editing.description_ar ?? "",
        department: editing.department ?? "",
      } : blank)
    }
  }
  const set = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }))
  const { data: departments } = useDepartments()

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...(editing ? {} : { handle: form.handle || slug(form.name) }),
        name: form.name,
        name_ar: form.name_ar || null,
        description: form.description || null,
        description_ar: form.description_ar || null,
        fields: form.fields.filter((f) => f.key && f.label),
        pricing_units: form.pricing_units,
        is_active: form.is_active,
        rank: Number(form.rank) || 0,
        department: form.department,
      }
      return adminApi(editing ? `/admin/service-types/${editing.id}` : "/admin/service-types", { method: "POST", body })
    },
    onSuccess: () => {
      toast.success("Saved")
      qc.invalidateQueries({ queryKey: ["admin-service-types"] })
      qc.invalidateQueries({ queryKey: ["departments"] })
      onOpenChange(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>{editing ? `Edit ${editing.name}` : "New service type"}</Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1"><Label>Name (English)</Label><Input value={form.name} onChange={(e) => set({ name: e.target.value })} /></div>
            <div className="flex flex-col gap-1"><Label>Name (Arabic)</Label><Input dir="rtl" value={form.name_ar} onChange={(e) => set({ name_ar: e.target.value })} /></div>
          </div>
          <div className="flex flex-col gap-1">
            <Label>Department</Label>
            <select
              className="h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"
              value={form.department}
              onChange={(e) => set({ department: e.target.value })}
              data-testid="type-department"
            >
              <option value="">Choose a department</option>
              {(departments ?? []).map((d) => <option key={d.handle} value={d.handle}>{d.name}{d.is_active ? "" : " (hidden)"}</option>)}
            </select>
            <Text size="xsmall" className="text-ui-fg-subtle">Only this department's teams can sell this type.</Text>
          </div>
          {!editing ? (
            <div className="flex flex-col gap-1">
              <Label>Handle</Label>
              <Input placeholder={slug(form.name) || "e.g. guides"} value={form.handle} onChange={(e) => set({ handle: slug(e.target.value) })} />
              <Text size="xsmall" className="text-ui-fg-subtle">Used inside the system. It can't be changed later.</Text>
            </div>
          ) : null}
          <div className="flex flex-col gap-1"><Label>Description (English)</Label><Textarea rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} /></div>
          <div className="flex flex-col gap-1"><Label>Description (Arabic)</Label><Textarea dir="rtl" rows={2} value={form.description_ar} onChange={(e) => set({ description_ar: e.target.value })} /></div>
          <div className="flex flex-col gap-2">
            <Label>How teams can charge</Label>
            <div className="flex flex-wrap gap-3">
              {UNITS.map((u) => (
                <label key={u} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.pricing_units.includes(u)}
                    onCheckedChange={(c) => set({ pricing_units: c === true ? [...form.pricing_units, u] : form.pricing_units.filter((x) => x !== u) })}
                  />
                  {u.replace("_", " ")}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Details teams fill in</Label>
            <FieldEditor fields={form.fields} onChange={(fields) => set({ fields })} />
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm"><Switch checked={form.is_active} onCheckedChange={(v) => set({ is_active: v })} /> Active</label>
            <div className="flex items-center gap-2"><Label>Order</Label><Input size="small" type="number" className="w-20" value={form.rank} onChange={(e) => set({ rank: Number(e.target.value) })} /></div>
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild><Button variant="secondary">Cancel</Button></Drawer.Close>
          <Button disabled={form.name.trim().length < 2 || form.pricing_units.length === 0 || !form.department} isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

export default function ServiceTypesPage() {
  const [drawer, setDrawer] = useState<{ open: boolean; editing: ServiceType | null }>({ open: false, editing: null })
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-service-types"],
    queryFn: () => adminApi<{ service_types: ServiceType[] }>("/admin/service-types"),
  })
  const types = data?.service_types ?? []
  const { data: departments } = useDepartments()
  const deptName = (h: string | null) => departments?.find((d) => d.handle === h)?.name ?? null

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading>Service types</Heading>
          <Text size="small" className="text-ui-fg-subtle">The kinds of service teams list. Each type belongs to one department, and only that department's teams can sell it.</Text>
        </div>
        <Button size="small" onClick={() => setDrawer({ open: true, editing: null })}>New type</Button>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Type</Table.HeaderCell>
              <Table.HeaderCell>Department</Table.HeaderCell>
              <Table.HeaderCell>Details asked</Table.HeaderCell>
              <Table.HeaderCell>Charged</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {types.map((t) => (
              <Table.Row key={t.id}>
                <Table.Cell>
                  <div className="flex flex-col py-2">
                    <Text size="small" weight="plus">{t.name}{t.name_ar ? <span className="text-ui-fg-muted ms-2" dir="rtl">{t.name_ar}</span> : null}</Text>
                    <Text size="xsmall" className="text-ui-fg-muted">{t.handle}</Text>
                  </div>
                </Table.Cell>
                <Table.Cell>
                  {deptName(t.department) ? <Text size="small">{deptName(t.department)}</Text> : <Badge color="orange" size="2xsmall">No department</Badge>}
                </Table.Cell>
                <Table.Cell><Text size="small">{t.fields.map((f) => f.label).join(", ") || "—"}</Text></Table.Cell>
                <Table.Cell><Text size="small">{t.pricing_units.map((u) => u.replace("_", " ")).join(", ")}</Text></Table.Cell>
                <Table.Cell><Badge color={t.is_active ? "green" : "grey"} size="2xsmall">{t.is_active ? "Active" : "Hidden"}</Badge></Table.Cell>
                <Table.Cell><Button size="small" variant="transparent" onClick={() => setDrawer({ open: true, editing: t })}>Edit</Button></Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
      <TypeDrawer open={drawer.open} onOpenChange={(open) => setDrawer((d) => ({ ...d, open }))} editing={drawer.editing} />
    </Container>
  )
}
