import { createSelector } from '@reduxjs/toolkit'
import { indexLetter } from 'lib/indexLetter'
import getVisibleArtists from './getVisibleArtists'

const getAlphaPickerMap = createSelector(
  [getVisibleArtists],
  (artists) => {
    const map: Record<string, number> = { '#': 0 } // letters to row numbers
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
    let c = 0

    artists.result.forEach((artistId, i) => {
      const char = indexLetter(artists.entities[artistId].name)
      const distance = chars.indexOf(char) - c

      if (distance >= 0) {
        c += distance
        map[chars[c]] = i
        c++
      }
    })

    return map
  })

export default getAlphaPickerMap
