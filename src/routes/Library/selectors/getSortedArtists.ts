import { createSelector } from '@reduxjs/toolkit'
import { RootState } from 'store/store'
import { getPinyinCollator, indexLetter, isHan, pinyinLetter } from 'lib/indexLetter'
import type { ArtistsState } from '../modules/artists'

const getArtists = (state: RootState) => state.artists

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

// '#' (digits, symbols) first, then A-Z, then other scripts
const rank = (letter: string) => {
  const i = letter ? LETTERS.indexOf(letter) : -1
  if (i !== -1) return i + 1
  return /\p{L}/u.test(letter) ? LETTERS.length + 1 : 0
}

// the server's code point order leaves Han names after Z, out of the A-Z picker's reach
const getSortedArtists = createSelector(
  [getArtists],
  (artists): ArtistsState => {
    const col = getPinyinCollator()
    if (!col) return artists

    const name = (artistId: number) => artists.entities[artistId].name
    const han = artists.result.filter(artistId => isHan(name(artistId)))
    if (!han.length) return artists

    han.sort((a, b) => col.compare(name(a), name(b)))
    // pinyin order keeps these ascending; a name before the first initial goes under '#'
    const hanRanks = han.map(artistId => rank(pinyinLetter(name(artistId)) ?? '#'))

    const result: number[] = []
    let h = 0

    for (const artistId of artists.result) {
      if (isHan(name(artistId))) continue

      const r = rank(indexLetter(name(artistId)))
      while (h < han.length && hanRanks[h] < r) result.push(han[h++])
      result.push(artistId)
    }

    while (h < han.length) result.push(han[h++])

    return { ...artists, result }
  },
)

export default getSortedArtists
