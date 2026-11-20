import { Minus, Plus } from 'lucide-react'
import { cx, fieldLabel } from '../ui'

interface NumberFieldProps {
  id: string
  label: string
  /** Small text under the label, e.g. the unit. */
  hint?: string
  value: string
  onChange: (value: string) => void
  /** "decimal" opens the keypad with a decimal point; "numeric" opens digits only. */
  mode: 'decimal' | 'numeric'
  step: number
  min: number
  invalid?: boolean
}

const stepper =
  'flex h-14 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-200 text-zinc-800 active:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:active:bg-zinc-700'

/** Large number input with − / + buttons, so most changes need no keyboard. */
export function NumberField({
  id,
  label,
  hint,
  value,
  onChange,
  mode,
  step,
  min,
  invalid,
}: NumberFieldProps) {
  const nudge = (direction: 1 | -1) => {
    const current = Number(value.replace(',', '.'))
    const base = Number.isFinite(current) ? current : 0
    const next = Math.max(min, Math.round((base + direction * step) * 100) / 100)
    onChange(String(next))
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="w-16 shrink-0">
        <span className={cx(fieldLabel, 'block')}>{label}</span>
        {hint && <span className="text-xs text-zinc-400">{hint}</span>}
      </label>
      <button type="button" className={stepper} onClick={() => nudge(-1)} aria-label={`Decrease ${label}`}>
        <Minus className="size-5" />
      </button>
      <input
        id={id}
        type="text"
        inputMode={mode}
        autoComplete="off"
        enterKeyHint="done"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        aria-invalid={invalid || undefined}
        className={cx(
          'h-14 min-w-0 flex-1 rounded-xl border bg-white text-center text-2xl font-semibold tabular-nums text-zinc-900 focus:outline-none focus:ring-2 dark:bg-zinc-950 dark:text-zinc-100',
          invalid
            ? 'border-red-500 focus:ring-red-500/30'
            : 'border-zinc-300 focus:border-emerald-500 focus:ring-emerald-500/30 dark:border-zinc-700',
        )}
      />
      <button type="button" className={stepper} onClick={() => nudge(1)} aria-label={`Increase ${label}`}>
        <Plus className="size-5" />
      </button>
    </div>
  )
}
