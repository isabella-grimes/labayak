"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useI18n } from "@/i18n/I18nProvider"
import { searchPlaces, type Place } from "@/lib/data/places"

/** "Jeddah (JED)" — what the box shows once a place is picked. */
export const placeLabel = (p: Pick<Place, "city" | "code" | "kind">) =>
  p.kind === "city" && !/^[A-Z]{3}$/.test(p.code) ? p.city : `${p.city} (${p.code})`

/**
 * One box for airports and cities: type a code (JED, DAC), a city (Dhaka,
 * جدة) or a country, then pick from the list. The search sends the picked
 * code; leaving the box with text but no pick takes the best match.
 */
export function PlaceInput({
  label,
  purpose,
  value,
  onChange,
  placeholder,
  required,
  testId,
  className = "",
  inputClassName = "bg-component",
}: {
  label: string
  purpose: "flights" | "hotels"
  /** The picked code ("" when nothing is picked). */
  value: string
  onChange: (code: string, place: Place | null) => void
  placeholder?: string
  required?: boolean
  testId?: string
  className?: string
  /** Background of the box, to match the form's other fields. */
  inputClassName?: string
}) {
  const { t, lang } = useI18n()
  const id = useId()
  const listId = `${id}-list`
  const [text, setText] = useState(value)
  const [places, setPlaces] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(false)
  const picked = useRef<string>("")
  const seq = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = async (q: string) => {
    const n = ++seq.current
    setLoading(true)
    const res = await searchPlaces(q, purpose, lang === "ar" ? "ar" : "en")
    if (n !== seq.current) return res
    setPlaces(res)
    setActive(0)
    setLoading(false)
    return res
  }

  // Show a readable label for a code set from outside (e.g. the default JED).
  useEffect(() => {
    if (!value) {
      if (picked.current) setText("")
      picked.current = ""
      return
    }
    if (value === picked.current) return
    let live = true
    searchPlaces(value, purpose, lang === "ar" ? "ar" : "en").then((res) => {
      if (!live) return
      const hit = res.find((p) => p.code.toLowerCase() === value.toLowerCase())
      picked.current = value
      setText(hit ? placeLabel(hit) : value)
    })
    return () => {
      live = false
    }
  }, [value, purpose, lang])

  // Typing: search after a short pause. A picked box shows popular places.
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => void load(picked.current ? "" : text), 120)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, open])

  const pick = (p: Place) => {
    picked.current = p.code
    setText(placeLabel(p))
    setOpen(false)
    onChange(p.code, p)
  }

  /** Leaving the box: keep the pick, or take the best match for the typed text. */
  const settle = async () => {
    setOpen(false)
    const typed = text.trim()
    if (!typed) {
      if (value) onChange("", null)
      return
    }
    if (picked.current && value === picked.current) return
    const res = places.length && !loading ? places : await load(typed)
    const best = res.find((p) => p.code.toLowerCase() === typed.toLowerCase()) ?? res[0]
    if (best) pick(best)
    else onChange("", null)
  }

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      if (!open) return setOpen(true)
      const step = e.key === "ArrowDown" ? 1 : -1
      setActive((i) => (places.length ? (i + step + places.length) % places.length : 0))
    } else if (e.key === "Enter" && open && places[active]) {
      e.preventDefault()
      pick(places[active])
    } else if (e.key === "Escape") {
      setOpen(false)
    }
  }

  const sub = (p: Place) =>
    p.kind === "metro"
      ? t("places.allAirports", { codes: (p.airports ?? []).join(", ") })
      : p.kind === "airport"
        ? `${p.name} · ${p.country_name}`
        : p.country_name

  return (
    <div className={`relative label-md space-y-1 ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && places[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        required={required}
        value={text}
        placeholder={placeholder}
        data-testid={testId}
        data-code={value}
        onChange={(e) => {
          setText(e.target.value)
          picked.current = ""
          setOpen(true)
        }}
        onFocus={(e) => {
          e.target.select()
          setOpen(true)
        }}
        onBlur={() => void settle()}
        onKeyDown={onKey}
        className={`w-full rounded-sm border px-3 py-2 label-md ${inputClassName}`}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute start-0 top-full z-30 mt-1 max-h-80 w-max min-w-full max-w-[min(28rem,calc(100vw-2rem))] overflow-auto rounded-sm border bg-primary py-1 shadow-lg"
        >
          {places.length ? (
            places.map((p, i) => (
              <li
                key={`${p.kind}-${p.code}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // Pick before the input's blur settles on something else.
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(p)
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${i === active ? "bg-component-hover" : ""}`}
              >
                <span
                  dir="ltr"
                  className="min-w-12 rounded-sm border px-1.5 py-0.5 text-center font-mono label-sm font-semibold"
                >
                  {/^[A-Z]{3}$/.test(p.code) ? p.code : "🕋"}
                </span>
                <span className="grid min-w-0 text-start">
                  <span className="truncate text-primary">{p.city}</span>
                  <span className="truncate label-sm text-secondary">{sub(p)}</span>
                </span>
              </li>
            ))
          ) : (
            <li className="px-3 py-2 label-sm text-secondary" role="status">
              {loading ? t("places.searching") : t("places.noMatch")}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
