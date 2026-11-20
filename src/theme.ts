import { useSyncExternalStore } from 'react'
import { getSettings, subscribeSettings, type ThemeChoice } from './settings'

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

const THEME_COLORS = { light: '#f4f4f5', dark: '#09090b' }

function resolveDark(theme: ThemeChoice): boolean {
  return theme === 'dark' || (theme === 'system' && darkQuery.matches)
}

function isDarkNow(): boolean {
  return resolveDark(getSettings().theme)
}

/** Puts the `dark` class, colour scheme and browser bar colour on the page. */
function applyTheme(): void {
  const dark = isDarkNow()
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light)
}

/** Keeps the page theme in step with the setting and, for "System", the phone. */
export function initTheme(): void {
  applyTheme()
  subscribeSettings(applyTheme)
  darkQuery.addEventListener('change', applyTheme)
}

function subscribe(onChange: () => void) {
  const unsubscribe = subscribeSettings(onChange)
  darkQuery.addEventListener('change', onChange)
  return () => {
    unsubscribe()
    darkQuery.removeEventListener('change', onChange)
  }
}

/** True when the app is showing its dark theme. */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, isDarkNow)
}

/**
 * Chart colours. Line and "best" colours were checked with the dataviz palette validator
 * against both card surfaces (white and zinc-900); the best dot is also larger and ringed,
 * so it never relies on colour alone.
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
