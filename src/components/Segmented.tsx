import { cx } from '../ui'

interface SegmentedProps<T extends string> {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}

/** A row of mutually exclusive options, like iOS's segmented control. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-zinc-200 p-1 dark:bg-zinc-800"
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cx(
              'h-10 rounded-lg text-sm font-semibold',
              selected
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100'
                : 'text-zinc-600 active:bg-zinc-300 dark:text-zinc-400 dark:active:bg-zinc-700',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
