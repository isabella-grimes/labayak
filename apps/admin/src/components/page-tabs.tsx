import { Suspense, type ComponentType, type LazyExoticComponent } from "react"
import { useSearchParams } from "react-router-dom"
import { Tabs, Text } from "@medusajs/ui"

export type PageTab = { id: string; label: string; Section: ComponentType | LazyExoticComponent<ComponentType> }

/**
 * Tabs for pages that merge several screens into one sidebar entry. The open
 * tab is kept in ?tab= so links (e.g. in emails) can point at it, and each
 * tab's code loads only when it is opened.
 */
export function PageTabs({ tabs }: { tabs: PageTab[] }) {
  const [params, setParams] = useSearchParams()
  const current = tabs.some((t) => t.id === params.get("tab")) ? params.get("tab")! : tabs[0].id
  const Active = tabs.find((t) => t.id === current)!.Section
  return (
    <div className="flex flex-col gap-3">
      <Tabs
        value={current}
        onValueChange={(v) => {
          const next = new URLSearchParams(params)
          next.set("tab", v)
          setParams(next, { replace: true })
        }}
      >
        <Tabs.List>
          {tabs.map((t) => (
            <Tabs.Trigger key={t.id} value={t.id} data-testid={`tab-${t.id}`}>
              {t.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>
      <Suspense fallback={<Text className="px-2 py-4 text-ui-fg-subtle">Loading…</Text>}>
        <Active />
      </Suspense>
    </div>
  )
}
