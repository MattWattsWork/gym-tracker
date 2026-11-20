import { useSyncExternalStore } from 'react'
import type { WeightUnit } from './lib/units'

export type ThemeChoice = 'system' | 'light' | 'dark'

export interface Settings {
  unit: WeightUnit
  theme: ThemeChoice
  /** When the last JSON backup was exported (ISO timestamp). */
  lastBackupAt?: string
  /** The Home-screen install tip was closed. */
  installHintDismissed?: boolean
}

/** Also read by the inline script in index.html, which applies the theme before first paint. */
export const SETTINGS_KEY = 'gym-tracker:settings'
const DEFAULTS: Settings = { unit: 'kg', theme: 'system' }

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

let current = load()
const listeners = new Set<() => void>()

export function getSettings(): Settings {
  return current
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(current))
  } catch {
    // Storage blocked: keep the setting for this session only.
  }
  listeners.forEach((listener) => listener())
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Display preferences, kept on this device. */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings)
}
