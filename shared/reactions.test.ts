import { describe, expect, it } from 'vitest'
import { REACTION_GROUPS, REACTION_SLOTS, getReactionCategory, pickReactions } from './reactions'

describe('pickReactions', () => {
  it('fills each slot from its category without repeats', () => {
    for (let seed = -1; seed < 200; seed++) {
      const set = pickReactions(seed)

      expect(set).toHaveLength(REACTION_SLOTS.length)
      expect(new Set(set).size).toBe(set.length)
      set.forEach((emoji, i) => expect(REACTION_GROUPS[REACTION_SLOTS[i]]).toContain(emoji))
    }
  })

  it('is stable per seed and varies across seeds', () => {
    expect(pickReactions(42)).toEqual(pickReactions(42))

    const distinct = new Set(Array.from({ length: 20 }, (_, i) => pickReactions(i).join('')))
    expect(distinct.size).toBeGreaterThan(1)
  })
})

describe('REACTION_GROUPS', () => {
  it('has no emoji in more than one group', () => {
    const all = Object.values(REACTION_GROUPS).flat()
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('getReactionCategory', () => {
  it('maps known emoji and rejects others', () => {
    expect(getReactionCategory('🔥')).toBe('positive')
    expect(getReactionCategory('🍅')).toBe('negative')
    expect(getReactionCategory('x')).toBeUndefined()
  })
})
