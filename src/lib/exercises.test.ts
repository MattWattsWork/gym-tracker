import { describe, expect, it } from 'vitest'
import { NO_GROUP, filterExercises, groupExercises } from './exercises'

const list = [
  { id: 1, name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { id: 2, name: 'Bench Press', muscleGroup: 'Chest' },
  { id: 3, name: 'Farmer Carry' },
  { id: 4, name: 'Dip', muscleGroup: 'Chest' },
  { id: 5, name: 'Neck Curl', muscleGroup: 'Neck' },
]

describe('groupExercises', () => {
  it('orders groups like the muscle group list, then custom groups, then ungrouped', () => {
    expect(groupExercises(list).map((g) => g.group)).toEqual(['Chest', 'Shoulders', 'Neck', NO_GROUP])
  })

  it('sorts names within a group', () => {
    expect(groupExercises(list)[0].exercises.map((e) => e.name)).toEqual(['Bench Press', 'Dip'])
  })
})

describe('filterExercises', () => {
  it('matches name or muscle group, ignoring case', () => {
    expect(filterExercises(list, 'PRESS').map((e) => e.id)).toEqual([1, 2])
    expect(filterExercises(list, 'chest').map((e) => e.id)).toEqual([2, 4])
  })

  it('returns everything for an empty query', () => {
    expect(filterExercises(list, '  ')).toHaveLength(list.length)
  })
})
