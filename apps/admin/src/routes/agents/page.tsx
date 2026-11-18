import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Text } from "@medusajs/ui"
import { Users } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Agents",
  icon: Users,
  rank: 1,
}

type Agent = {
  id: string
  email: string
  company_name: string | null
  phone: string | null
  status: "approved" | "suspended"
  department_id: string | null
  department_name: string | null
  created_at: string
  wallet_balance: number
  pending_topups: number
  purchases: number
  purchases_total: number
  sales: number
  sales_revenue: number
  profit: number
  live_packages: number
}
type Tx = { id: string; type: "credit" | "debit"; amount: number; reason: string; note: string | null; balance_after: number; created_at: string }
type Topup = {
  id: string
  customer_id: string
  amount: number
  bank_name: string
  transfer_reference: string
  status: "pending" | "approved" | "rejected"
  admin_note: string | null
  created_at: string
  customer: { email: string; company_name: string | null } | null
}

const sar = (n: number) => `SAR ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const select = "h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"

function Statement({ id }: { id: string }) {
  const { data } = useQuery({
    queryKey: ["agent-wallet", id],
    queryFn: () => adminApi<{ transactions: Tx[] }>(`/admin/wallet/wallets/${id}`),
  })
  if (!data) return <Text size="small" className="px-6 py-3 text-ui-fg-muted">Loading…</Text>
  if (!data.transactions.length) return <Text size="small" className="px-6 py-3 text-ui-fg-muted">No wallet activity yet.</Text>
  return (
    <div className="flex flex-col gap-1 bg-ui-bg-subtle px-6 py-3">
      {data.transactions.slice(0, 20).map((t) => (
        <div key={t.id} className="flex justify-between gap-4 text-sm">
          <span className="text-ui-fg-subtle">
            {new Date(t.created_at).toLocaleDateString("en-GB")} · {t.reason.replace(/_/g, " ")}
            {t.note ? ` · ${t.note}` : ""}
          </span>
          <span>
            {t.type === "credit" ? "+" : "−"}
            {sar(t.amount)} → {sar(t.balance_after)}
          </span>
        </div>
      ))}
    </div>
  )
}

function AgentsList() {
  const [q, setQ] = useState("")
  const [dept, setDept] = useState("")
  const [open, setOpen] = useState<string | null>(null)
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-agents"], queryFn: () => adminApi<{ agents: Agent[] }>("/admin/agents") })
  const agents = data?.agents ?? []
  const departments = [...new Map(agents.map((a) => [a.department_id ?? "", a.department_name ?? "No department"])).entries()]
  const shown = agents.filter(
    (a) =>
      (!dept || (a.department_id ?? "") === dept) &&
      (!q || `${a.company_name} ${a.email} ${a.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()))
  )
  const total = (k: keyof Agent) => shown.reduce((s, a) => s + Number(a[k] || 0), 0)
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-1 px-6 py-4">
        <Heading>Agents</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Every agency, the department that looks after it, its wallet, what it bought and what it sold to customers. Departments create,
          suspend and delete their agents and approve their wallet top-ups; this page is for monitoring.
        </Text>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        <Input size="small" className="max-w-xs" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={select} value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">All departments</option>
          {departments.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <Text size="small" className="ms-auto text-ui-fg-subtle">
          {shown.length} agents · wallets {sar(total("wallet_balance"))} · bought {sar(total("purchases_total"))} · customer sales {sar(total("sales_revenue"))}
        </Text>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agent</Table.HeaderCell>
              <Table.HeaderCell>Department</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Wallet</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Bought</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Customer sales</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Agent profit</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Live packages</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {shown.map((a) => (
              <AgentRow key={a.id} a={a} open={open === a.id} toggle={() => setOpen(open === a.id ? null : a.id)} />
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

function AgentRow({ a, open, toggle }: { a: Agent; open: boolean; toggle: () => void }) {
  return (
    <>
      <Table.Row data-testid="admin-agent-row">
        <Table.Cell>
          <Text size="small" weight="plus">{a.company_name || a.email}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {a.email}
            {a.phone ? ` · ${a.phone}` : ""}
          </Text>
        </Table.Cell>
        <Table.Cell>{a.department_name ?? <Badge size="2xsmall" color="orange">None</Badge>}</Table.Cell>
        <Table.Cell>
          <Badge size="2xsmall" color={a.status === "approved" ? "green" : "grey"}>{a.status === "approved" ? "Active" : "Suspended"}</Badge>
        </Table.Cell>
        <Table.Cell className="text-end">
          {sar(a.wallet_balance)}
          {a.pending_topups ? <Text size="xsmall" className="text-ui-fg-subtle">{a.pending_topups} top-up(s) waiting</Text> : null}
        </Table.Cell>
        <Table.Cell className="text-end">
          {a.purchases} · {sar(a.purchases_total)}
        </Table.Cell>
        <Table.Cell className="text-end">
          {a.sales} · {sar(a.sales_revenue)}
        </Table.Cell>
        <Table.Cell className="text-end">{sar(a.profit)}</Table.Cell>
        <Table.Cell className="text-end">{a.live_packages}</Table.Cell>
        <Table.Cell>
          <Button size="small" variant="transparent" onClick={toggle}>
            {open ? "Hide" : "Wallet"}
          </Button>
        </Table.Cell>
      </Table.Row>
      {open && (
        <tr>
          <td colSpan={9} className="p-0">
            <Statement id={a.id} />
          </td>
        </tr>
      )}
    </>
  )
}

function Topups() {
  const [status, setStatus] = useState("pending")
  const { data } = useQuery({
    queryKey: ["admin-topups", status],
    queryFn: () => adminApi<{ topups: Topup[] }>(`/admin/wallet/topups?limit=100${status ? `&status=${status}` : ""}`),
  })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
        <div>
          <Heading>Wallet top-ups</Heading>
          <Text size="small" className="text-ui-fg-subtle">Bank transfers agents sent to top up their wallet. Each agent's department checks and approves them.</Text>
        </div>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Waiting</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </select>
      </div>
      {(data?.topups ?? []).length === 0 ? (
        <Text size="small" className="px-6 py-6 text-ui-fg-muted">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agent</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Amount</Table.HeaderCell>
              <Table.HeaderCell>Transfer</Table.HeaderCell>
              <Table.HeaderCell>Sent</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data!.topups.map((t) => (
              <Table.Row key={t.id}>
                <Table.Cell>{t.customer?.company_name || t.customer?.email || t.customer_id}</Table.Cell>
                <Table.Cell className="text-end">{sar(t.amount)}</Table.Cell>
                <Table.Cell>
                  {t.bank_name} · {t.transfer_reference}
                </Table.Cell>
                <Table.Cell>{new Date(t.created_at).toLocaleDateString("en-GB")}</Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={t.status === "approved" ? "green" : t.status === "rejected" ? "red" : "orange"}>
                    {t.status === "pending" ? "Waiting" : t.status === "approved" ? "Approved" : "Rejected"}
                  </Badge>
                  {t.admin_note ? <Text size="xsmall" className="text-ui-fg-subtle">{t.admin_note}</Text> : null}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

/** Read-only monitoring of agents (agencies). Merges the old Agencies, Wallets, Customers and Customer Groups pages. */
export default function AgentsPage() {
  return (
    <PageTabs
      tabs={[
        { id: "agents", label: "Agents", Section: AgentsList },
        { id: "topups", label: "Wallet top-ups", Section: Topups },
      ]}
    />
  )
}
