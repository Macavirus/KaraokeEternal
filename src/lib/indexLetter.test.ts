import { describe, it, expect } from 'vitest'
import { indexLetter, pinyinLetter } from './indexLetter'

describe('indexLetter', () => {
  it('files Han names under their pinyin initial, traditional or simplified', () => {
    const names: Record<string, string> = {
      張學友: 'Z', 陳百強: 'C', 黎明: 'L', 劉德華: 'L', 呂方: 'L', 譚詠麟: 'T', 徐小鳳: 'X',
      關淑怡: 'G', 黃凱芹: 'H', 齊秦: 'Q', 鄧麗君: 'D', 王菲: 'W', 阿杜: 'A', 梅艷芳: 'M',
      蔡依林: 'C', 孫燕姿: 'S', 那英: 'N', 歐陽菲菲: 'O', 潘瑋柏: 'P', 任賢齊: 'R', 葉倩文: 'Y',
      費玉清: 'F', 柯以敏: 'K', 鄂: 'E', 八: 'B', 杰: 'J', 发大财: 'F', 大日子: 'D',
    }

    for (const [name, letter] of Object.entries(names)) {
      expect([name, pinyinLetter(name)]).toEqual([name, letter])
    }
  })

  it('uses the first character otherwise', () => {
    expect(indexLetter('BEYOND')).toBe('B')
    expect(indexLetter('abba')).toBe('A')
    expect(indexLetter('10cc')).toBe('1')
    expect(indexLetter('Édith Piaf')).toBe('E')
    expect(indexLetter('\'Til Tuesday')).toBe('T')
    expect(indexLetter('張學友')).toBe('Z')
  })
})
