import { describe, expect, it } from 'vitest'
import { isInFinalStretch } from './getReactionQueueId'

describe('isInFinalStretch', () => {
  it('is true only in the last 15 seconds', () => {
    expect(isInFinalStretch(0, 180)).toBe(false)
    expect(isInFinalStretch(164.9, 180)).toBe(false)
    expect(isInFinalStretch(165, 180)).toBe(true)
    expect(isInFinalStretch(179, 180)).toBe(true)
  })

  it('covers all of a song shorter than the window', () => {
    expect(isInFinalStretch(0, 10)).toBe(true)
  })

  it('is false when the length is unknown', () => {
    expect(isInFinalStretch(100, undefined)).toBe(false)
    expect(isInFinalStretch(100, 0)).toBe(false)
  })
})
