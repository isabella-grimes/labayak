import { useQuery } from "@tanstack/react-query"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { adminApi } from "../lib/api"

type ServerPlugin = { id: string; name: string; source: string; active: boolean; summary: string; how: string }

/** Admin → Plugins → Server plugins: official Medusa modules and Mercur blocks, switched on in the server's .env. */
export default function ServerPlugins() {
  const { data, isLoading } = useQuery({ queryKey: ["server-plugins"], queryFn: () => adminApi<{ plugins: ServerPlugin[] }>("/admin/plugins/server") })
  if (isLoading || !data) return <Text className="text-ui-fg-subtle">Loading…</Text>
  return (
    <div className="flex flex-col gap-3">
      <Text size="small" className="text-ui-fg-subtle">
        These load when the server starts, so they are switched on in the server's .env (then restart), not from this page.
      </Text>
      {data.plugins.map((p) => (
        <Container key={p.id} className="flex flex-col gap-1 px-6 py-4" data-testid={`server-plugin-${p.id}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Heading level="h2">{p.name}</Heading>
            <Badge size="2xsmall" color="blue">{p.source}</Badge>
            <Badge size="2xsmall" color={p.active ? "green" : "grey"}>{p.active ? "Active" : "Not active"}</Badge>
          </div>
          <Text size="small">{p.summary}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{p.how}</Text>
        </Container>
      ))}
    </div>
  )
}
