import { describe, expect, it } from 'vitest'
import { REACTION_GROUPS } from 'shared/reactions'
import { SPICY_SOUNDS, getSpicySoundPath } from './spicySounds'

describe('SPICY_SOUNDS', () => {
  it('gives every reaction emoji a clip', () => {
    for (const emoji of Object.values(REACTION_GROUPS).flat()) {
      expect(getSpicySoundPath(emoji), emoji).toMatch(/^assets\/sfx\/[a-z-]+\.mp3$/)
    }
  })

  it('uses each clip once', () => {
    const slugs = Object.values(SPICY_SOUNDS)
    expect(new Set(slugs).size).toBe(slugs.length)
  })
})
