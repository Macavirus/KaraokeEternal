// The first character, in pinyin collation order, of each initial that pinyin uses
// (there are no I, U or V syllables); a name belongs to the last one it sorts after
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

// the A-Z letter a Han name is filed under, by its pinyin initial
export const pinyinLetter = (name: string): string | null => {
  const col = getPinyinCollator()
  if (!col) return null

  let letter = null

  for (let i = 0; i < PINYIN_BOUNDS.length && col.compare(name, PINYIN_BOUNDS[i]) >= 0; i++) {
    letter = PINYIN_LETTERS[i]
  }

  return letter
}

// the letter a name is filed under in the A-Z picker
export const indexLetter = (name: string): string =>
  (isHan(name) && pinyinLetter(name)) || name.charAt(0).toUpperCase()
