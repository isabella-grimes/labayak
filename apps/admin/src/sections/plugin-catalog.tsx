import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Checkbox, Container, Heading, Input, Label, Switch, Text, toast } from "@medusajs/ui"
import { adminApi } from "../lib/api"

type Field = {
  key: string
  label: string
  type: "text" | "secret" | "select" | "multiselect" | "boolean" | "number"
  required?: boolean
  help?: string
  placeholder?: string
  options?: { value: string; label: string }[]
}
type Plugin = {
  id: string
  name: string
  category: string
  summary: string
  docs_url: string
  fields: Field[]
  testable: boolean
  test_label?: string
  test_needs?: "phone"
  enabled: boolean
  config: Record<string, unknown>
  secrets: Record<string, { set: boolean; preview: string | null; readable: boolean }>
  missing: string[]
  updated_at: string | null
}
type Log = { id: string; event: string; status: "ok" | "error" | "skipped"; ref: string | null; message: string | null; external_id: string | null; created_at: string }

const select = "h-8 w-full rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"

function Activity({ plugin }: { plugin: Plugin }) {
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ["plugin-logs", plugin.id], queryFn: () => adminApi<{ logs: Log[] }>(`/admin/plugins/${plugin.id}/logs?limit=20`) })
  const resend = useMutation({
    mutationFn: (l: Log) => adminApi<{ result: string }>("/admin/plugins/odoo/sync", { method: "POST", body: { kind: l.event.startsWith("purchase") ? "purchase" : "booking", id: l.ref } }),
    onSuccess: (r) => {
      toast[r.result === "ok" ? "success" : "error"](r.result === "ok" ? "Sent to Odoo" : "Odoo didn't accept it: see the latest line")
      qc.invalidateQueries({ queryKey: ["plugin-logs", plugin.id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const logs = data?.logs ?? []
  if (!logs.length) return <Text size="small" className="text-ui-fg-muted">Nothing yet.</Text>
  return (
    <div className="flex flex-col gap-1" data-testid={`activity-${plugin.id}`}>
      {logs.map((l) => (
        <div key={l.id} className="flex flex-wrap items-center gap-2 text-sm">
          <Badge size="2xsmall" color={l.status === "ok" ? "green" : l.status === "error" ? "red" : "grey"}>
            {l.status === "ok" ? "Done" : l.status === "error" ? "Failed" : "Skipped"}
          </Badge>
          <span className="text-ui-fg-subtle">{new Date(l.created_at).toLocaleString("en-GB")}</span>
          <span>{l.event.replace(/_/g, " ")}</span>
          {l.message && <span className="text-ui-fg-subtle">· {l.message}</span>}
          {plugin.id === "odoo" && l.status === "error" && l.ref && (
            <Button size="small" variant="transparent" isLoading={resend.isPending} onClick={() => resend.mutate(l)}>
              Send again
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}

function PluginCard({ plugin }: { plugin: Plugin }) {
  const qc = useQueryClient()
  const [config, setConfig] = useState<Record<string, unknown>>(plugin.config)
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [replacing, setReplacing] = useState<Record<string, boolean>>({})
  const [phone, setPhone] = useState("")
  const [open, setOpen] = useState(plugin.enabled)
  const [showLog, setShowLog] = useState(false)
  useEffect(() => setConfig(plugin.config), [plugin.updated_at]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (body: { enabled?: boolean; config?: Record<string, unknown>; secrets?: Record<string, string | null> }) =>
      adminApi(`/admin/plugins/${plugin.id}`, { method: "POST", body }),
    onSuccess: (_d, body) => {
      toast.success(body.enabled === undefined ? `${plugin.name} saved` : `${plugin.name} switched ${body.enabled ? "on" : "off"}`)
      setSecrets({})
      setReplacing({})
      qc.invalidateQueries({ queryKey: ["plugins"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const test = useMutation({
    mutationFn: () => adminApi<{ ok: boolean; message: string }>(`/admin/plugins/${plugin.id}/test`, { method: "POST", body: phone ? { phone } : {} }),
    onSuccess: (r) => {
      toast[r.ok ? "success" : "error"](r.message)
      qc.invalidateQueries({ queryKey: ["plugin-logs", plugin.id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const typedSecrets = Object.fromEntries(Object.entries(secrets).filter(([, v]) => v.trim()))
  const saveAll = (enabled?: boolean) => save.mutate({ ...(enabled === undefined ? {} : { enabled }), config, secrets: typedSecrets })

  const field = (f: Field) => {
    const v = config[f.key]
    if (f.type === "secret") {
      const s = plugin.secrets[f.key]
      if (s?.set && !replacing[f.key]) {
        return (
          <div className="flex items-center gap-2">
            <Input size="small" disabled value={s.readable ? `Saved · ${s.preview}` : "Saved, but can't be read with this server's PLUGIN_SECRETS_KEY: enter it again"} />
            <Button size="small" variant="secondary" type="button" onClick={() => setReplacing({ ...replacing, [f.key]: true })}>
              Replace
            </Button>
          </div>
        )
      }
      return (
        <Input
          size="small"
          type="password"
          autoComplete="new-password"
          name={`${plugin.id}-${f.key}`}
          placeholder={f.placeholder}
          value={secrets[f.key] ?? ""}
          onChange={(e) => setSecrets({ ...secrets, [f.key]: e.target.value })}
        />
      )
    }
    if (f.type === "select") {
      return (
        <select className={select} value={String(v ?? "")} onChange={(e) => setConfig({ ...config, [f.key]: e.target.value })}>
          {f.options!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )
    }
    if (f.type === "multiselect") {
      const list = Array.isArray(v) ? (v as string[]) : []
      return (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {f.options!.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={list.includes(o.value)}
                onCheckedChange={(c) => setConfig({ ...config, [f.key]: c ? [...list, o.value] : list.filter((x) => x !== o.value) })}
              />
              {o.label}
            </label>
          ))}
        </div>
      )
    }
    if (f.type === "boolean") {
      return <Switch checked={Boolean(v)} onCheckedChange={(c) => setConfig({ ...config, [f.key]: c })} />
    }
    return (
      <Input
        size="small"
        name={`${plugin.id}-${f.key}`}
        type={f.type === "number" ? "number" : "text"}
        placeholder={f.placeholder}
        value={v === null || v === undefined ? "" : String(v)}
        onChange={(e) => setConfig({ ...config, [f.key]: e.target.value })}
      />
    )
  }

  return (
    <Container className="flex flex-col gap-3 p-0" data-testid={`plugin-${plugin.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-4">
        <div className="flex max-w-3xl flex-col gap-1">
          <div className="flex items-center gap-2">
            <Heading level="h2">{plugin.name}</Heading>
            <Badge size="2xsmall" color={plugin.enabled ? "green" : "grey"}>
              {plugin.enabled ? "On" : "Off"}
            </Badge>
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            {plugin.summary}{" "}
            <a href={plugin.docs_url} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">
              Docs
            </a>
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            data-testid={`toggle-${plugin.id}`}
            checked={plugin.enabled}
            onCheckedChange={(c) => (c ? saveAll(true) : save.mutate({ enabled: false }))}
          />
          <Button size="small" variant="transparent" onClick={() => setOpen(!open)}>
            {open ? "Hide settings" : "Settings"}
          </Button>
        </div>
      </div>
      {open && (
        <form
          className="flex flex-col gap-3 border-t px-6 py-4"
          onSubmit={(e) => {
            e.preventDefault()
            saveAll()
          }}
        >
          <div className="grid gap-3 md:grid-cols-2">
            {plugin.fields.map((f) => (
              <div key={f.key} className={`flex flex-col gap-1 ${f.type === "multiselect" ? "md:col-span-2" : ""}`}>
                <Label size="small">
                  {f.label}
                  {f.required ? "" : " (optional)"}
                </Label>
                {field(f)}
                {f.help && <Text size="xsmall" className="text-ui-fg-subtle">{f.help}</Text>}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="small" type="submit" isLoading={save.isPending} data-testid={`save-${plugin.id}`}>
              Save
            </Button>
            {plugin.testable && (
              <>
                {plugin.test_needs === "phone" && (
                  <Input size="small" className="max-w-[180px]" placeholder="Phone, e.g. 05XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
                )}
                <Button size="small" variant="secondary" type="button" isLoading={test.isPending} onClick={() => test.mutate()} data-testid={`test-${plugin.id}`}>
                  {plugin.test_label ?? "Test"}
                </Button>
              </>
            )}
            <Button size="small" variant="transparent" type="button" onClick={() => setShowLog(!showLog)}>
              {showLog ? "Hide activity" : "Activity"}
            </Button>
            {plugin.missing.length > 0 && (
              <Text size="xsmall" className="text-ui-fg-muted">
                Needed to switch on: {plugin.missing.join(", ")}
              </Text>
            )}
          </div>
          {showLog && <Activity plugin={plugin} />}
        </form>
      )}
    </Container>
  )
}

/** Admin → Plugins → Plugins: built-in add-ons the admin switches on with their keys. */
export default function PluginCatalog() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["plugins"],
    queryFn: () => adminApi<{ plugins: Plugin[]; categories: Record<string, string> }>("/admin/plugins"),
  })
  if (isLoading) return <Text className="text-ui-fg-subtle">Loading…</Text>
  if (error || !data) return <Text className="text-ui-fg-error">{(error as Error)?.message ?? "Couldn't load plugins"}</Text>
  return (
    <div className="flex flex-col gap-6">
      <Text size="small" className="text-ui-fg-subtle">
        Switch a plugin on and enter its keys. Secret keys are stored encrypted, shown only masked, and can be replaced but never read back.
      </Text>
      {Object.entries(data.categories).map(([cat, name]) => (
        <section key={cat} className="flex flex-col gap-3">
          <Heading level="h2">{name}</Heading>
          {data.plugins
            .filter((p) => p.category === cat)
            .map((p) => (
              <PluginCard key={p.id} plugin={p} />
            ))}
        </section>
      ))}
    </div>
  )
}
