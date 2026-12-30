import { createSelector } from '@reduxjs/toolkit'
import { RootState } from 'store/store'
import { getPinyinCollator, isHan, pinyinLetter } from 'lib/indexLetter'
import type { ArtistsState } from '../modules/artists'

const getArtists = (state: RootState) => state.artists

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

// '#' (digits, symbols) first, then A-Z, then other scripts
const rank = (letter: string) => {
  const i = LETTERS.indexOf(letter)
  if (i !== -1) return i + 1
  return /\p{L}/u.test(letter) ? LETTERS.length + 1 : 0
}

// The server orders artists by code point, which puts every Han name after Z
// where the A-Z picker can't reach it. File those under their pinyin initial,
// after the other artists with that letter; everything else keeps its order.
const getSortedArtists = createSelector(
  [getArtists],
  (artists): ArtistsState => {
    const col = getPinyinCollator()
    if (!col) return artists

    const name = (artistId: number) => artists.entities[artistId].name
    const han = artists.result.filter(artistId => isHan(name(artistId)))
    if (!han.length) return artists

    han.sort((a, b) => col.compare(name(a), name(b)))
    const hanRanks = han.map(artistId => rank(pinyinLetter(name(artistId)) ?? '#'))

    const result: number[] = []
    let h = 0

    for (const artistId of artists.result) {
      if (isHan(name(artistId))) continue

      const r = rank(name(artistId).charAt(0).toUpperCase())
      while (h < han.length && hanRanks[h] < r) result.push(han[h++])
      result.push(artistId)
    }

    while (h < han.length) result.push(han[h++])

    return { ...artists, result }
  },
)

export default getSortedArtists
