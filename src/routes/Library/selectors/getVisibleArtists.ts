import { createSelector } from '@reduxjs/toolkit'
import { RootState } from 'store/store'
import { LANGUAGE_UNSPECIFIED } from '../modules/library'
import getSortedArtists from './getSortedArtists'
import type { ArtistsState } from '../modules/artists'

const getSongs = (state: RootState) => state.songs
const getFilterLanguage = (state: RootState) => state.library.filterLanguage

// artists for the artist list; with a language filter, only those with songs in
// that language, each holding just those songs
const getVisibleArtists = createSelector(
  [getSortedArtists, getSongs, getFilterLanguage],
  (artists, songs, filterLanguage): ArtistsState => {
    if (filterLanguage === null) return artists

    const result: number[] = []
    const entities: ArtistsState['entities'] = {}

    for (const artistId of artists.result) {
      const artist = artists.entities[artistId]
      const songIds = artist.songIds.filter(songId =>
        (songs.entities[songId]?.language ?? LANGUAGE_UNSPECIFIED) === filterLanguage,
      )

      if (songIds.length) {
        result.push(artistId)
        entities[artistId] = { ...artist, songIds }
      }
    }

    return { result, entities }
  },
)

export default getVisibleArtists
