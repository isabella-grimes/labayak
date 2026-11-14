import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Badge, Container, Heading, Select, Table, Text } from "@medusajs/ui"
import { BuildingStorefront } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Hotel Bookings",
  icon: BuildingStorefront,
  rank: 4,
}

type Booking = {
  id: string
  status: "quoted" | "confirmed" | "failed" | "cancelled"
  hotel_name: string
  city: string | null
  checkin: string
  checkout: string
  rooms: { name: string; board: string }[]
  net_amount: number
  sell_amount: number
  margin: number
  refund_amount: number | null
  supplier_booking_id: string | null
  hotel_confirmation_code: string | null
  sandbox: boolean
  channel?: "b2b" | "b2c"
  created_at: string
  customer: { email: string; company_name: string | null } | null
}

type Response = {
  bookings: Booking[]
  count: number
  supplier: { name: string; configured: boolean; sandbox: boolean; markup_percent: number; markup_percent_b2c?: number }
}

const color = { quoted: "grey", confirmed: "green", failed: "red", cancelled: "orange" } as const

export default function HotelBookingsPage() {
  const [status, setStatus] = useState("all")
  const { data, isLoading, error } = useQuery({
    queryKey: ["hotel-bookings", status],
    queryFn: () =>
      adminApi<Response>(`/admin/hotel-bookings?limit=100${status === "all" ? "" : `&status=${status}`}`),
  })

  const confirmed = data?.bookings.filter((b) => b.status === "confirmed") ?? []
  const revenue = confirmed.reduce((s, b) => s + b.sell_amount, 0)
  const margin = confirmed.reduce((s, b) => s + b.margin, 0)

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading>Hotel Bookings</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Rooms booked by agencies through {data?.supplier.name ?? "the hotel supplier"}, paid from
            their wallets.
          </Text>
        </div>
        {data && (
          <div className="flex items-center gap-2">
            <Badge color={data.supplier.sandbox ? "orange" : "green"} size="small">
              {data.supplier.configured ? (data.supplier.sandbox ? "Sandbox" : "Live") : "Not configured"}
            </Badge>
            <Badge color="blue" size="small">
              Agents markup {data.supplier.markup_percent}%
            </Badge>
            {data.supplier.markup_percent_b2c != null ? (
              <Badge color="purple" size="small">Customers markup {data.supplier.markup_percent_b2c}%</Badge>
            ) : null}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4 px-6 py-4">
        <div>
          <Text size="xsmall" className="text-ui-fg-subtle">Confirmed bookings (shown)</Text>
          <Text weight="plus">{confirmed.length}</Text>
        </div>
        <div>
          <Text size="xsmall" className="text-ui-fg-subtle">Sales</Text>
          <Text weight="plus">{formatSar(revenue)}</Text>
        </div>
        <div>
          <Text size="xsmall" className="text-ui-fg-subtle">Labayak margin</Text>
          <Text weight="plus">{formatSar(margin)}</Text>
        </div>
      </div>

      <div className="flex justify-end px-6 py-3">
        <div className="w-[180px]">
          <Select value={status} onValueChange={setStatus} size="small">
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">All</Select.Item>
              <Select.Item value="confirmed">Confirmed</Select.Item>
              <Select.Item value="cancelled">Cancelled</Select.Item>
              <Select.Item value="failed">Failed</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Buyer</Table.HeaderCell>
            <Table.HeaderCell>Hotel</Table.HeaderCell>
            <Table.HeaderCell>Stay</Table.HeaderCell>
            <Table.HeaderCell>Cost</Table.HeaderCell>
            <Table.HeaderCell>Buyer paid</Table.HeaderCell>
            <Table.HeaderCell>Margin</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {isLoading && (
            <Table.Row>
              <Table.Cell>Loading…</Table.Cell>
            </Table.Row>
          )}
          {error && (
            <Table.Row>
              <Table.Cell className="text-ui-fg-error">{(error as Error).message}</Table.Cell>
            </Table.Row>
          )}
          {!isLoading && !data?.bookings.length && (
            <Table.Row>
              <Table.Cell className="text-ui-fg-subtle">No hotel bookings yet</Table.Cell>
            </Table.Row>
          )}
          {data?.bookings.map((b) => (
            <Table.Row key={b.id}>
              <Table.Cell>
                <div className="flex flex-col items-start gap-1">
                  <span>{b.customer?.company_name || b.customer?.email || "—"}</span>
                  <Badge color={b.channel === "b2c" ? "purple" : "blue"} size="2xsmall">
                    {b.channel === "b2c" ? "Customer site" : "Agents site"}
                  </Badge>
                </div>
              </Table.Cell>
              <Table.Cell>
                <div className="flex flex-col">
                  <Text size="small" weight="plus">{b.hotel_name}</Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {b.rooms.length} room(s) · {b.rooms[0]?.board}
                    {b.supplier_booking_id ? ` · ${b.supplier_booking_id}` : ""}
                  </Text>
                </div>
              </Table.Cell>
              <Table.Cell>
                {b.checkin} → {b.checkout}
              </Table.Cell>
              <Table.Cell>{formatSar(b.net_amount)}</Table.Cell>
              <Table.Cell>
                {formatSar(b.sell_amount)}
                {b.refund_amount != null && (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    refunded {formatSar(b.refund_amount)}
                  </Text>
                )}
              </Table.Cell>
              <Table.Cell>{formatSar(b.margin)}</Table.Cell>
              <Table.Cell>
                <Badge color={color[b.status]} size="2xsmall">
                  {b.status}
                </Badge>
                {b.sandbox && (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    test
                  </Text>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  )
}
