export type WeightUnit = 'kg' | 'lb'

export const LB_PER_KG = 2.20462262185

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Weight as shown on screen: kg to 2 decimals (1.25 kg plates), lb to 1 decimal. */
export function kgToDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? roundTo(kg, 2) : roundTo(kg * LB_PER_KG, 1)
}

/** Typed value to stored kg. Not rounded, so a typed lb value converts back exactly. */
export function displayToKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value / LB_PER_KG
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${kgToDisplay(kg, unit)} ${unit}`
}

/** Amount the − / + buttons change the weight by. */
export function weightStep(unit: WeightUnit): number {
  return unit === 'kg' ? 2.5 : 5
}
