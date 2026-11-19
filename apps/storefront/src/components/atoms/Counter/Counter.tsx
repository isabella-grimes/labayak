"use client"

/**
 * A − / + counter for travellers. The value is announced to screen readers,
 * and each button says what it changes.
 */
export function Counter({
  label,
  hint,
  value,
  min,
  max,
  onChange,
  testId,
}: {
  label: string
  hint?: string
  value: number
  min: number
  max: number
  onChange: (n: number) => void
  testId?: string
}) {
  const btn =
    "flex h-8 w-8 items-center justify-center rounded-full border bg-component text-lg leading-none text-primary hover:bg-component-hover disabled:cursor-not-allowed disabled:opacity-40"
  return (
    <div className="flex items-center justify-between gap-3" data-testid={testId}>
      <div className="min-w-0">
        <p className="label-md text-primary">{label}</p>
        {hint ? <p className="label-sm text-secondary">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2" dir="ltr">
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          aria-label={`${label} −`}
          data-testid={testId && `${testId}-minus`}
        >
          −
        </button>
        <output className="w-6 text-center label-md font-semibold tabular-nums" aria-live="polite" aria-label={label}>
          {value}
        </output>
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={`${label} +`}
          data-testid={testId && `${testId}-plus`}
        >
          +
        </button>
      </div>
    </div>
  )
}
