import { useEffect, useState } from "react"
import { Checkbox, Label, Text } from "@medusajs/ui"
import { defineCustomFieldsConfig } from "@mercurjs/dashboard-sdk"
import { createFormHelper } from "@mercurjs/dashboard-shared"
import { vendorApi } from "../lib/api"

type SignupType = { id: string; handle: string; name: string; name_ar: string | null; description: string | null }

/** Multi-select of the service types the admin has switched on. */
function ServiceTypesInput({ field }: { field?: { value?: unknown; onChange: (v: unknown) => void } }) {
  const [types, setTypes] = useState<SignupType[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const value = Array.isArray(field?.value) ? (field!.value as string[]) : []

  useEffect(() => {
    vendorApi<{ service_types: SignupType[] }>("/vendor/provider-signup/service-types", { auth: false })
      .then((r) => setTypes(r.service_types))
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <Text size="small" className="text-ui-fg-error">{error}</Text>
  if (!types) return <Text size="small" className="text-ui-fg-subtle">Loading…</Text>

  const toggle = (id: string, on: boolean) =>
    field?.onChange(on ? [...new Set([...value, id])] : value.filter((v) => v !== id))

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {types.map((t) => {
        const checked = value.includes(t.id)
        return (
          <label
            key={t.id}
            htmlFor={`svt-${t.id}`}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
              checked ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base bg-ui-bg-base"
            }`}
          >
            <Checkbox id={`svt-${t.id}`} checked={checked} onCheckedChange={(c) => toggle(t.id, c === true)} />
            <div className="flex flex-col">
              <Label htmlFor={`svt-${t.id}`} className="font-medium">
                {t.name}
                {t.name_ar ? <span className="text-ui-fg-muted ms-2" dir="rtl">{t.name_ar}</span> : null}
              </Label>
              {t.description ? <Text size="xsmall" className="text-ui-fg-subtle">{t.description}</Text> : null}
            </div>
          </label>
        )
      })}
    </div>
  )
}

const form = createFormHelper()

export default defineCustomFieldsConfig({
  model: "seller",
  forms: [
    {
      zone: "onboarding",
      tab: "services",
      label: "Type of services",
      rank: 15,
      optional: false,
      fields: {
        service_type_ids: form.define({
          validation: form.array(form.string()).min(1, "Choose at least one type of service"),
          defaultValue: [],
          label: "What services will you provide to Umrah agencies?",
          description:
            "Labayak reviews your account and each service type. Once approved, you can list your services and fees.",
          component: ServiceTypesInput as any,
        }),
      },
    },
  ],
})
