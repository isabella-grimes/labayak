import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Checkbox, Container, Heading, Input, Label, Switch, Table, Text, toast } from "@medusajs/ui"
import { PuzzleSolid } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Integrations",
  icon: PuzzleSolid,
  rank: 7,
}

type Integrations = {
  hotels: {
    enabled: boolean
    key_set: boolean
    key_preview: string | null
    key_source: "panel" | "server" | null
    sandbox: boolean
    markup_b2b: number | null
    markup_b2c: number | null
  }
  flights: { enabled: boolean }
  payments: { b2b: string[]; b2c: string[] }
  payment_methods: { id: string; name: string; configured: boolean }[]
  email: {
    enabled: boolean
    from_name: string | null
    admin_email: string | null
    smtp_configured: boolean
    from_address: string | null
    smtp_host: string | null
  }
}

const KEY_HELP: Record<string, string> = {
  pp_bank_transfer_bank_transfer: "Add LABAYAK_BANK_NAME and the other bank lines to the server keys file, then run the installer again.",
  pp_stripe_stripe: "Add STRIPE_API_KEY and NEXT_PUBLIC_STRIPE_KEY to the server keys file, then run the installer again.",
  pp_tabby_tabby: "Add TABBY_SECRET_KEY and TABBY_MERCHANT_CODE to the server keys file, then run the installer again.",
  pp_tamara_tamara: "Add TAMARA_API_TOKEN to the server keys file, then run the installer again.",
}

function useIntegrations() {
  return useQuery({
    queryKey: ["integrations"],
    queryFn: () => adminApi<{ integrations: Integrations }>("/admin/integrations").then((r) => r.integrations),
  })
}

function useSave(message = "Saved") {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi<{ integrations: Integrations }>("/admin/integrations", { method: "POST", body }),
    onSuccess: (r) => {
      qc.setQueryData(["integrations"], r.integrations)
      toast.success(message)
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

function HotelsSection({ data }: { data: Integrations }) {
  const save = useSave()
  const [key, setKey] = useState("")
  const [b2b, setB2b] = useState(data.hotels.markup_b2b === null ? "" : String(data.hotels.markup_b2b))
  const [b2c, setB2c] = useState(data.hotels.markup_b2c === null ? "" : String(data.hotels.markup_b2c))
  const test = useMutation({
    mutationFn: () => adminApi<{ ok: boolean; message: string }>("/admin/integrations/test-hotels", { method: "POST", body: {} }),
    onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(`LiteAPI: ${r.message}`)),
    onError: (e: Error) => toast.error(e.message),
  })
  const num = (v: string) => (v.trim() === "" ? null : Number(v))

  return (
    <Container className="divide-y p-0">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Hotel search (LiteAPI)</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Live hotel prices and booking near the Haram on both sites.
          </Text>
        </div>
        <label className="flex items-center gap-2">
          <Text size="small">{data.hotels.enabled ? "On" : "Off"}</Text>
          <Switch checked={data.hotels.enabled} onCheckedChange={(v) => save.mutate({ hotels: { enabled: v } })} />
        </label>
      </div>
      <div className="flex flex-col gap-4 px-6 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Text size="small" weight="plus">API key</Text>
          {data.hotels.key_set ? (
            <>
              <Text size="small" className="font-mono">{data.hotels.key_preview}</Text>
              <Badge size="2xsmall" color={data.hotels.sandbox ? "orange" : "green"}>{data.hotels.sandbox ? "Sandbox (test)" : "Live"}</Badge>
              <Badge size="2xsmall" color="grey">{data.hotels.key_source === "panel" ? "Saved here" : "From the server"}</Badge>
            </>
          ) : (
            <Badge size="2xsmall" color="red">Not set</Badge>
          )}
          <Button size="small" variant="secondary" disabled={!data.hotels.key_set} isLoading={test.isPending} onClick={() => test.mutate()}>
            Test connection
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <Label size="small">Replace the key</Label>
            <Input size="small" type="password" autoComplete="off" className="w-80" placeholder="Paste a LiteAPI key" value={key} onChange={(e) => setKey(e.target.value)} />
          </div>
          <Button
            size="small"
            disabled={key.trim().length < 8}
            isLoading={save.isPending}
            onClick={() => save.mutate({ hotels: { api_key: key.trim() } }, { onSuccess: () => setKey("") })}
          >
            Save key
          </Button>
          {data.hotels.key_source === "panel" ? (
            <Button size="small" variant="transparent" onClick={() => save.mutate({ hotels: { api_key: null } })}>
              Remove (use the server's key)
            </Button>
          ) : null}
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">
          The key is stored on the server and never shown again in full. Changing it takes effect straight away.
        </Text>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label size="small">Markup, agents site (%)</Label>
            <Input size="small" type="number" min={0} max={100} step="0.5" className="w-36" placeholder="Default 8" value={b2b} onChange={(e) => setB2b(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label size="small">Markup, customer site (%)</Label>
            <Input size="small" type="number" min={0} max={100} step="0.5" className="w-36" placeholder="Default 15" value={b2c} onChange={(e) => setB2c(e.target.value)} />
          </div>
          <Button size="small" variant="secondary" isLoading={save.isPending} onClick={() => save.mutate({ hotels: { markup_b2b: num(b2b), markup_b2c: num(b2c) } })}>
            Save markups
          </Button>
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">
          Added on top of the supplier's price. Leave empty to use the default. New searches use the new markup; quotes already given keep their price.
        </Text>
      </div>
    </Container>
  )
}

function FlightsSection({ data }: { data: Integrations }) {
  const save = useSave()
  return (
    <Container className="divide-y p-0">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Flight search (LiteAPI)</Heading>
          <Text size="small" className="text-ui-fg-subtle">Uses the same LiteAPI key as hotels.</Text>
        </div>
        <label className="flex items-center gap-2">
          <Text size="small">{data.flights.enabled ? "On" : "Off"}</Text>
          <Switch checked={data.flights.enabled} onCheckedChange={(v) => save.mutate({ flights: { enabled: v } })} />
        </label>
      </div>
      <div className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          Live fares on the agents site, used by agencies to plan packages. Fares are a guide: flights are booked after the customer pays.
        </Text>
      </div>
    </Container>
  )
}

function PaymentsSection({ data }: { data: Integrations }) {
  const save = useSave("Payment methods saved")
  const [b2b, setB2b] = useState<string[]>(data.payments.b2b)
  const [b2c, setB2c] = useState<string[]>(data.payments.b2c)
  useEffect(() => {
    setB2b(data.payments.b2b)
    setB2c(data.payments.b2c)
  }, [data.payments])
  const toggle = (list: string[], set: (v: string[]) => void, id: string, on: boolean) =>
    set(on ? [...new Set([...list, id])] : list.filter((x) => x !== id))
  const dirty = JSON.stringify([...b2b].sort()) !== JSON.stringify([...data.payments.b2b].sort()) || JSON.stringify([...b2c].sort()) !== JSON.stringify([...data.payments.b2c].sort())

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Payment methods</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Choose which methods each site offers at checkout. The rule is enforced on the server, not only hidden on the page.
        </Text>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Method</Table.HeaderCell>
            <Table.HeaderCell>Gateway</Table.HeaderCell>
            <Table.HeaderCell>Agents site (B2B)</Table.HeaderCell>
            <Table.HeaderCell>Customer site (B2C)</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {data.payment_methods.map((m) => (
            <Table.Row key={m.id}>
              <Table.Cell>
                <div className="flex flex-col py-2">
                  <Text size="small" weight="plus">{m.name}</Text>
                  {!m.configured && KEY_HELP[m.id] ? <Text size="xsmall" className="text-ui-fg-subtle">{KEY_HELP[m.id]}</Text> : null}
                </div>
              </Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall" color={m.configured ? "green" : "orange"}>{m.configured ? "Ready" : "Keys missing"}</Badge>
              </Table.Cell>
              <Table.Cell>
                <Checkbox checked={b2b.includes(m.id)} onCheckedChange={(c) => toggle(b2b, setB2b, m.id, c === true)} aria-label={`${m.name} on the agents site`} />
              </Table.Cell>
              <Table.Cell>
                <Checkbox checked={b2c.includes(m.id)} onCheckedChange={(c) => toggle(b2c, setB2c, m.id, c === true)} aria-label={`${m.name} on the customer site`} />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <Button size="small" disabled={!dirty || !b2b.length || !b2c.length} isLoading={save.isPending} onClick={() => save.mutate({ payments: { b2b, b2c } })}>
          Save payment methods
        </Button>
        {!b2b.length || !b2c.length ? <Text size="small" className="text-ui-fg-error">Each site needs at least one method.</Text> : null}
        <Text size="xsmall" className="text-ui-fg-subtle">
          A method with "Keys missing" stays hidden at checkout even when ticked. Gateway secret keys are kept in the server keys file
          (/root/labayak-keys.env), not in this panel.
        </Text>
      </div>
    </Container>
  )
}

function EmailSection({ data }: { data: Integrations }) {
  const save = useSave("Email settings saved")
  const e = data.email
  const [fromName, setFromName] = useState(e.from_name ?? "")
  const [adminEmail, setAdminEmail] = useState(e.admin_email ?? "")
  const [testTo, setTestTo] = useState(e.admin_email ?? "")
  useEffect(() => {
    setFromName(e.from_name ?? "")
    setAdminEmail(e.admin_email ?? "")
  }, [e.from_name, e.admin_email])
  const test = useMutation({
    mutationFn: () => adminApi("/admin/integrations/test-email", { method: "POST", body: { to: testTo } }),
    onSuccess: () => toast.success(`Test email sent to ${testTo}`),
    onError: (err: Error) => toast.error(err.message),
  })
  return (
    <Container className="divide-y p-0" data-testid="email-section">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Emails</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Booking, payment and approval emails to customers, agencies and providers, in English and Arabic. Providers also see each message in
            their panel under Notifications.
          </Text>
        </div>
        <label className="flex items-center gap-2">
          <Text size="small">{e.enabled ? "On" : "Off"}</Text>
          <Switch checked={e.enabled} onCheckedChange={(v) => save.mutate({ email: { enabled: v } })} />
        </label>
      </div>
      <div className="flex flex-col gap-1 px-6 py-4">
        <div className="flex items-center gap-2">
          <Text size="small" weight="plus">Mail server</Text>
          {e.smtp_configured ? <Badge size="2xsmall" color="green">Set up</Badge> : <Badge size="2xsmall" color="orange">Not set up</Badge>}
        </div>
        <Text size="small" className="text-ui-fg-subtle">
          {e.smtp_configured
            ? `Sending from ${e.from_address} through ${e.smtp_host}.`
            : "Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM to the server keys file, then run the installer again. Until then emails are only written to the server log."}
        </Text>
      </div>
      <div className="grid gap-4 px-6 py-4 md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label size="small" weight="plus">Sender name</Label>
          <Input value={fromName} onChange={(ev) => setFromName(ev.target.value)} placeholder="Labayak" />
        </div>
        <div className="flex flex-col gap-1">
          <Label size="small" weight="plus">Admin inbox</Label>
          <Input type="email" value={adminEmail} onChange={(ev) => setAdminEmail(ev.target.value)} placeholder="payments@labayak.com" />
          <Text size="xsmall" className="text-ui-fg-subtle">Gets an email when a customer pays and the payment needs confirming.</Text>
        </div>
        <div className="md:col-span-2">
          <Button size="small" isLoading={save.isPending} onClick={() => save.mutate({ email: { from_name: fromName.trim() || null, admin_email: adminEmail.trim() || null } })}>
            Save
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-4">
        <Input className="w-72" type="email" value={testTo} onChange={(ev) => setTestTo(ev.target.value)} placeholder="you@example.com" />
        <Button size="small" variant="secondary" disabled={!e.smtp_configured || !/.+@.+\..+/.test(testTo)} isLoading={test.isPending} onClick={() => test.mutate()}>
          Send test email
        </Button>
      </div>
    </Container>
  )
}

export default function IntegrationsPage() {
  const { data, isLoading, error } = useIntegrations()
  if (isLoading) return <Container><Text className="text-ui-fg-subtle">Loading…</Text></Container>
  if (error || !data) return <Container><Text className="text-ui-fg-error">{(error as Error)?.message ?? "Could not load"}</Text></Container>
  return (
    <div className="flex flex-col gap-3">
      <HotelsSection data={data} />
      <FlightsSection data={data} />
      <PaymentsSection data={data} />
      <EmailSection data={data} />
    </div>
  )
}
