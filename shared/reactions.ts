export type ReactionCategory = 'funny' | 'negative' | 'positive'

export const REACTION_GROUPS: Record<ReactionCategory, string[]> = {
  funny: [
    '😂', '🤣', '🤪', '🙈', '🤡', '🐊', '🎺', '💀', '🤖', '🤮',
    '💩', '👻', '🐔', '🥸', '🫠', '👽', '🦆', '🐸', '🤓', '🦄',
    '❗', '🔔', '🐶',
  ],
  negative: ['😬', '🙉', '🥴', '🫣', '🍅', '🤨', '😵'],
  positive: ['🔥', '😍', '👏', '🙌', '🤩', '🤑'],
}

export const REACTION_SLOTS: ReactionCategory[] = ['funny', 'negative', 'positive', 'funny']

export const getReactionCategory = (emoji: string): ReactionCategory | undefined => {
  return (Object.keys(REACTION_GROUPS) as ReactionCategory[])
    .find(cat => REACTION_GROUPS[cat].includes(emoji))
}

// deterministic so every client in a room sees the same set for a given song
export const pickReactions = (seed: number): string[] => {
  let s = (Math.abs(Math.trunc(seed)) + 1) >>> 0
  const rand = () => {
    // mulberry32
    s = (s + 0x6D2B79F5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const used = new Set<string>()

  return REACTION_SLOTS.map((cat) => {
    const choices = REACTION_GROUPS[cat].filter(e => !used.has(e))
    const emoji = choices[Math.floor(rand() * choices.length)]
    used.add(emoji)
    return emoji
  })
}
