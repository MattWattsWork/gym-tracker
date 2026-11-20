/** Joins class names, skipping falsy values. */
export const cx = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ')

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold select-none transition-colors disabled:pointer-events-none disabled:opacity-40'

const buttonKinds = {
  primary:
    'bg-emerald-600 text-white active:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:active:bg-emerald-400',
  secondary:
    'bg-zinc-200 text-zinc-900 active:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:active:bg-zinc-700',
  danger: 'bg-red-600 text-white active:bg-red-700',
  ghost: 'text-zinc-700 active:bg-zinc-200 dark:text-zinc-200 dark:active:bg-zinc-800',
  ghostDanger: 'text-red-600 active:bg-red-50 dark:text-red-400 dark:active:bg-red-950',
} as const

const buttonSizes = {
  xl: 'h-16 text-lg',
  lg: 'h-14 text-base',
  md: 'h-12 text-base',
} as const

export function btn(
  kind: keyof typeof buttonKinds = 'primary',
  size: keyof typeof buttonSizes = 'lg',
): string {
  return `${buttonBase} ${buttonKinds[kind]} ${buttonSizes[size]}`
}

export const iconBtn =
  'inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-zinc-500 active:bg-zinc-200 dark:text-zinc-400 dark:active:bg-zinc-800'

export const card =
  'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800'

export const textInput =
  'h-12 w-full rounded-xl border border-zinc-300 bg-white px-3 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100'

export const fieldLabel =
  'text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400'

export const muted = 'text-zinc-500 dark:text-zinc-400'

/** Rounded toggle button, e.g. a muscle group or filter choice. */
export function chip(selected: boolean): string {
  return cx(
    'h-11 shrink-0 rounded-full px-4 text-sm font-medium ring-1',
    selected
      ? 'bg-emerald-600 text-white ring-emerald-600 dark:bg-emerald-500 dark:text-zinc-950 dark:ring-emerald-500'
      : 'bg-white text-zinc-700 ring-zinc-300 active:bg-zinc-100 dark:bg-zinc-950 dark:text-zinc-200 dark:ring-zinc-700 dark:active:bg-zinc-800',
  )
}

/** "1 set", "3 sets" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
