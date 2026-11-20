import { useSyncExternalStore } from 'react'

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

function subscribe(onChange: () => void) {
  darkQuery.addEventListener('change', onChange)
  return () => darkQuery.removeEventListener('change', onChange)
}

/** True when the app is showing its dark theme (follows the phone for now). */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, () => darkQuery.matches)
}

/**
 * Chart colours. Line and "new best" colours were checked with the dataviz palette validator
 * against both card surfaces (white and zinc-900); "new best" dots are also larger and ringed,
 * so they never rely on colour alone.
 */
export function chartColors(dark: boolean) {
  return {
    line: '#059669',
    best: '#d97706',
    surface: dark ? '#18181b' : '#ffffff',
    grid: dark ? '#27272a' : '#e4e4e7',
    axis: dark ? '#a1a1aa' : '#71717a',
    cursor: dark ? '#52525b' : '#a1a1aa',
  }
}
