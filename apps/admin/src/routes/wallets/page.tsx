import { Fragment, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Table,
  Tabs,
  Text,
  toast,
} from "@medusajs/ui"
import { CurrencyDollar } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Agency Wallets",
  icon: CurrencyDollar,
  rank: 3,
}

type Topup = {
  id: string
  customer_id: string
  amount: number
  bank_name: string
  transfer_reference: string
  transfer_date: string | null
  note: string | null
  status: "pending" | "approved" | "rejected"
  admin_note: string | null
  created_at: string
  customer: { email: string; company_name: string | null } | null
}

type WalletRow = {
  id: string
  customer_id: string
  balance: number
  updated_at: string
  customer: { email: string; company_name: string | null } | null
}

const statusColor = {
  pending: "orange",
  approved: "green",
  rejected: "red",
} as const

function TopupsTab() {
  const [status, setStatus] = useState("pending")
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["wallet-topups", status],
    queryFn: () =>
      adminApi<{ topups: Topup[]; count: number }>(
        `/admin/wallet/topups?status=${status}&limit=100`
      ),
  })

  const review = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) => {
      const admin_note =
        action === "reject"
          ? window.prompt("Reason for rejecting (shown to the agency):") ?? undefined
          : undefined
      return adminApi(`/admin/wallet/topups/${id}/${action}`, {
        method: "POST",
        body: admin_note ? { admin_note } : {},
      })
    },
    onSuccess: (_, v) => {
      toast.success(v.action === "approve" ? "Wallet credited" : "Top-up rejected")
      qc.invalidateQueries({ queryKey: ["wallet-topups"] })
      qc.invalidateQueries({ queryKey: ["wallets"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div>
      <div className="flex items-center justify-between px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          Check each transfer against the bank statement before approving.
          Approving credits the agency's wallet immediately.
        </Text>
        <div className="w-[160px]">
          <Select value={status} onValueChange={setStatus} size="small">
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="pending">Pending</Select.Item>
              <Select.Item value="approved">Approved</Select.Item>
              <Select.Item value="rejected">Rejected</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Agency</Table.HeaderCell>
            <Table.HeaderCell>Amount</Table.HeaderCell>
            <Table.HeaderCell>Bank</Table.HeaderCell>
            <Table.HeaderCell>Transfer ref.</Table.HeaderCell>
            <Table.HeaderCell>Submitted</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {isLoading && (
            <Table.Row>
              <Table.Cell>Loading…</Table.Cell>
            </Table.Row>
          )}
          {!isLoading && !data?.topups.length && (
            <Table.Row>
              <Table.Cell className="text-ui-fg-subtle">No {status} top-ups</Table.Cell>
            </Table.Row>
          )}
          {data?.topups.map((t) => (
            <Table.Row key={t.id}>
              <Table.Cell>
                <div className="flex flex-col">
                  <Text size="small" weight="plus">
                    {t.customer?.company_name || t.customer?.email || t.customer_id}
                  </Text>
                  {t.customer?.company_name && (
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      {t.customer.email}
                    </Text>
                  )}
                </div>
              </Table.Cell>
              <Table.Cell>{formatSar(t.amount)}</Table.Cell>
              <Table.Cell>{t.bank_name}</Table.Cell>
              <Table.Cell>
                <span className="font-mono">{t.transfer_reference}</span>
                {t.note && (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {t.note}
                  </Text>
                )}
              </Table.Cell>
              <Table.Cell>{new Date(t.created_at).toLocaleString()}</Table.Cell>
              <Table.Cell>
                <Badge color={statusColor[t.status]} size="2xsmall">
                  {t.status}
                </Badge>
                {t.admin_note && (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {t.admin_note}
                  </Text>
                )}
              </Table.Cell>
              <Table.Cell className="text-right">
                {t.status === "pending" && (
                  <div className="flex justify-end gap-2">
                    <Button
                      size="small"
                      variant="secondary"
                      isLoading={review.isPending}
                      onClick={() => review.mutate({ id: t.id, action: "reject" })}
                    >
                      Reject
                    </Button>
                    <Button
                      size="small"
                      isLoading={review.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Credit ${formatSar(t.amount)} to ${t.customer?.company_name || t.customer?.email}?`
                          )
                        ) {
                          review.mutate({ id: t.id, action: "approve" })
                        }
                      }}
                    >
                      Approve
                    </Button>
                  </div>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </div>
  )
}

function AdjustForm({ wallet, onDone }: { wallet: WalletRow; onDone: () => void }) {
  const [type, setType] = useState<"credit" | "debit">("credit")
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")

  const adjust = useMutation({
    mutationFn: () =>
      adminApi(`/admin/wallet/wallets/${wallet.customer_id}`, {
        method: "POST",
        body: { type, amount: Number(amount), note },
      }),
    onSuccess: () => {
      toast.success("Balance updated")
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="flex flex-wrap items-end gap-3 bg-ui-bg-subtle px-6 py-4">
      <div className="w-[120px]">
        <Label size="xsmall">Type</Label>
        <Select value={type} onValueChange={(v) => setType(v as any)} size="small">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="credit">Credit</Select.Item>
            <Select.Item value="debit">Debit</Select.Item>
          </Select.Content>
        </Select>
      </div>
      <div className="w-[140px]">
        <Label size="xsmall">Amount (SAR)</Label>
        <Input size="small" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="min-w-[240px] flex-1">
        <Label size="xsmall">Reason (shown on statement)</Label>
        <Input size="small" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button
        size="small"
        disabled={!Number(amount) || note.trim().length < 3}
        isLoading={adjust.isPending}
        onClick={() => adjust.mutate()}
      >
        Apply
      </Button>
    </div>
  )
}

function BalancesTab() {
  const [open, setOpen] = useState<string | null>(null)
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["wallets"],
    queryFn: () => adminApi<{ wallets: WalletRow[] }>(`/admin/wallet/wallets?limit=200`),
  })

  return (
    <Table>
      <Table.Header>
        <Table.Row>
          <Table.HeaderCell>Agency</Table.HeaderCell>
          <Table.HeaderCell>Balance</Table.HeaderCell>
          <Table.HeaderCell>Last change</Table.HeaderCell>
          <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {isLoading && (
          <Table.Row>
            <Table.Cell>Loading…</Table.Cell>
          </Table.Row>
        )}
        {data?.wallets.map((w) => (
          <Fragment key={w.id}>
            <Table.Row>
              <Table.Cell>{w.customer?.company_name || w.customer?.email || w.customer_id}</Table.Cell>
              <Table.Cell>
                <Text weight="plus">{formatSar(w.balance)}</Text>
              </Table.Cell>
              <Table.Cell>{new Date(w.updated_at).toLocaleString()}</Table.Cell>
              <Table.Cell className="text-right">
                <Button size="small" variant="secondary" onClick={() => setOpen(open === w.id ? null : w.id)}>
                  {open === w.id ? "Close" : "Adjust"}
                </Button>
              </Table.Cell>
            </Table.Row>
            {open === w.id && (
              <Table.Row>
                <td colSpan={4} className="p-0">
                  <AdjustForm
                    wallet={w}
                    onDone={() => {
                      setOpen(null)
                      qc.invalidateQueries({ queryKey: ["wallets"] })
                    }}
                  />
                </td>
              </Table.Row>
            )}
          </Fragment>
        ))}
      </Table.Body>
    </Table>
  )
}

export default function AgencyWalletsPage() {
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Agency Wallets</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Prepaid balances agencies use to pay for packages.
        </Text>
      </div>
      <Tabs defaultValue="topups">
        <Tabs.List className="px-6 pt-3">
          <Tabs.Trigger value="topups">Top-up requests</Tabs.Trigger>
          <Tabs.Trigger value="balances">Balances</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="topups">
          <TopupsTab />
        </Tabs.Content>
        <Tabs.Content value="balances">
          <BalancesTab />
        </Tabs.Content>
      </Tabs>
    </Container>
  )
}
