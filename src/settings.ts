import { useSyncExternalStore } from 'react'
import type { WeightUnit } from './lib/units'

export type ThemeChoice = 'system' | 'light' | 'dark'

export interface Settings {
  unit: WeightUnit
  theme: ThemeChoice
}

const KEY = 'gym-tracker:settings'
const DEFAULTS: Settings = { unit: 'kg', theme: 'system' }

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

let current = load()
const listeners = new Set<() => void>()

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Storage blocked: keep the setting for this session only.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Display preferences, kept on this device. */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, () => current)
}
