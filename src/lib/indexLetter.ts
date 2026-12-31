// each pinyin initial's first character in pinyin collation order (no I, U or V syllables)
const PINYIN_BOUNDS = [...'阿丷嚓咑妸发旮嗨丌咔垃呣拏喔妑七呥仨他屲夕丫帀']
const PINYIN_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ'

let collator: Intl.Collator | null | undefined

// null where the browser lacks pinyin collation
export const getPinyinCollator = (): Intl.Collator | null => {
  if (collator === undefined) {
    try {
      const c = new Intl.Collator('zh-u-co-pinyin')
      collator = c.resolvedOptions().collation === 'pinyin' ? c : null
    } catch {
      collator = null
    }
  }

  return collator
}

export const isHan = (name: string) => /^\p{Script=Han}/u.test(name)

export const pinyinLetter = (name: string): string | null => {
  const col = getPinyinCollator()
  if (!col) return null

  let letter = null

  for (let i = 0; i < PINYIN_BOUNDS.length && col.compare(name, PINYIN_BOUNDS[i]) >= 0; i++) {
    letter = PINYIN_LETTERS[i]
  }

  return letter
}

// accents and punctuation folded away, matching the server's sort
export const indexLetter = (name: string): string =>
  (isHan(name) && pinyinLetter(name)) || name.normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase()
