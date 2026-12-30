import { createSelector } from '@reduxjs/toolkit'
import { RootState } from 'store/store'

export const compareLanguages = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

const getSongs = (state: RootState) => state.songs

/**
 * Languages present in the library, A-Z, with song counts
 */
const getLanguages = createSelector(
  [getSongs],
  (songs) => {
    const counts = new Map<string, number>()
    let numUnspecified = 0

    for (const songId of songs.result) {
      const language = songs.entities[songId]?.language

      if (language) counts.set(language, (counts.get(language) ?? 0) + 1)
      else numUnspecified++
    }

    return {
      languages: [...counts.entries()]
        .sort((a, b) => compareLanguages(a[0], b[0]))
        .map(([name, count]) => ({ name, count })),
      numUnspecified,
    }
  },
)

export default getLanguages
