export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Full body',
  'Other',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const NO_GROUP = 'No muscle group'

export interface NamedExercise {
  id: number
  name: string
  muscleGroup?: string
}

export function isStandardGroup(group: string): group is MuscleGroup {
  return (MUSCLE_GROUPS as readonly string[]).includes(group)
}

/** Case-insensitive match on name or muscle group. */
export function filterExercises<T extends NamedExercise>(list: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...list]
  return list.filter(
    (e) => e.name.toLowerCase().includes(q) || (e.muscleGroup?.toLowerCase().includes(q) ?? false),
  )
}

/** Groups by muscle group: standard groups in list order, then custom groups A–Z, then ungrouped. */
export function groupExercises<T extends NamedExercise>(
  list: readonly T[],
): Array<{ group: string; exercises: T[] }> {
  const groups = new Map<string, T[]>()
  for (const exercise of list) {
    const group = exercise.muscleGroup || NO_GROUP
    groups.set(group, [...(groups.get(group) ?? []), exercise])
  }
  const rank = (group: string) =>
    group === NO_GROUP ? 2000 : isStandardGroup(group) ? MUSCLE_GROUPS.indexOf(group) : 1000
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([group, exercises]) => ({
      group,
      exercises: exercises.sort((x, y) => x.name.localeCompare(y.name)),
    }))
}
