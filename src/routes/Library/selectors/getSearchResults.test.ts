import { describe, it, expect } from 'vitest'
import getSearchResults from './getSearchResults'
import getLanguages from './getLanguages'
import getVisibleArtists from './getVisibleArtists'
import getAlphaPickerMap from './getAlphaPickerMap'
import getSortedArtists from './getSortedArtists'

interface Fixture {
  artists: { artistId: number, name: string, songIds: number[] }[]
  songs: { songId: number, artistId: number, title: string, language?: string | null }[]
  filterStr?: string
  filterStarred?: boolean
  filterLanguage?: string | null
  sortByLanguage?: boolean
  starredSongs?: number[]
}

const buildState = (f: Fixture) => ({
  artists: {
    result: f.artists.map(a => a.artistId),
    entities: Object.fromEntries(f.artists.map(a => [a.artistId, a])),
  },
  songs: {
    result: f.songs.map(s => s.songId),
    entities: Object.fromEntries(f.songs.map(s => [s.songId, { ...s, language: s.language ?? null, duration: 0, numMedia: 1 }])),
  },
  library: {
    filterStr: f.filterStr ?? '',
    filterStarred: f.filterStarred ?? false,
    filterLanguage: f.filterLanguage ?? null,
    sortByLanguage: f.sortByLanguage ?? false,
  },
  userStars: {
    starredSongs: f.starredSongs ?? [],
    starredArtists: [] as number[],
  },
})

// Re-create the selector per test to bypass cross-test memoization.
const getResults = (state: ReturnType<typeof buildState>) => {
  // The default-exported selector is module-scoped and memoizes across calls.
  // For each call here we pass a fresh state object, but since we vary
  // filterStr/library between tests the memo key changes naturally.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return getSearchResults(state as any).songsResult
}

const beatles = { artistId: 1, name: 'The Beatles', songIds: [10, 11, 12] }
const stones = { artistId: 2, name: 'The Rolling Stones', songIds: [20, 21] }
const queen = { artistId: 3, name: 'Queen', songIds: [30] }

const songs = [
  { songId: 10, artistId: 1, title: 'All Together Now' },
  { songId: 11, artistId: 1, title: 'Yesterday' },
  { songId: 12, artistId: 1, title: 'Hey Jude' },
  { songId: 20, artistId: 2, title: 'Paint It Black' },
  { songId: 21, artistId: 2, title: 'Yesterday\'s Papers' },
  { songId: 30, artistId: 3, title: 'Bohemian Rhapsody' },
]

const libraryFixture: Omit<Fixture, 'filterStr'> = {
  artists: [beatles, stones, queen],
  songs,
}

describe('getSearchResults', () => {
  it('returns the full library when filterStr is empty', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: '' }))
    expect(result).toEqual([10, 11, 12, 20, 21, 30])
  })

  it('matches a multi-field query across artist + title', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: 'beatles all together' }))
    expect(result[0]).toBe(10) // "All Together Now"
    // other Beatles songs shouldn't match because "all" and "together" aren't in their titles
    expect(result).not.toContain(11)
    expect(result).not.toContain(12)
  })

  it('is order-independent for multi-token queries', () => {
    const a = getResults(buildState({ ...libraryFixture, filterStr: 'beatles all together' }))
    const b = getResults(buildState({ ...libraryFixture, filterStr: 'all together beatles' }))
    const c = getResults(buildState({ ...libraryFixture, filterStr: 'together beatles all' }))
    expect(a).toEqual(b)
    expect(a).toEqual(c)
  })

  it('returns all of an artist\'s songs for a single-word artist query, sorted by title', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: 'beatles' }))
    expect(result).toEqual([10, 12, 11]) // All Together Now, Hey Jude, Yesterday — alphabetical
  })

  it('matches a title-only query across any artist', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: 'yesterday' }))
    expect(result).toContain(11) // Beatles - Yesterday
    expect(result).toContain(21) // Stones - Yesterday's Papers
  })

  it('tolerates typos within fuzzy threshold', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: 'beetles' }))
    expect(result.length).toBeGreaterThan(0)
    // first match should be a Beatles song
    expect([10, 11, 12]).toContain(result[0])
  })

  it('returns empty array when no songs match all tokens', () => {
    const result = getResults(buildState({ ...libraryFixture, filterStr: 'zzzzz xxxxx' }))
    expect(result).toEqual([])
  })

  describe('special characters', () => {
    const fixture: Omit<Fixture, 'filterStr'> = {
      artists: [
        { artistId: 4, name: 'Big & Rich', songIds: [40] },
        { artistId: 5, name: 'Sigur Rós', songIds: [50] },
        { artistId: 6, name: 'Jason Mraz', songIds: [60] },
        { artistId: 7, name: 'AC/DC', songIds: [70] },
      ],
      songs: [
        { songId: 40, artistId: 4, title: 'Save a Horse' },
        { songId: 50, artistId: 5, title: 'Hoppípolla' },
        { songId: 60, artistId: 6, title: 'I\'m Yours' },
        { songId: 70, artistId: 7, title: 'Back in Black' },
      ],
    }

    it('ignores symbol-only tokens', () => {
      expect(getResults(buildState({ ...fixture, filterStr: 'big & rich' }))).toEqual([40])
      expect(getResults(buildState({ ...fixture, filterStr: '&' }))).toEqual([40, 50, 60, 70])
      expect(getResults(buildState({ ...fixture, filterStr: 'big &' }))).toEqual([40])
    })

    it('treats a spaced "&" as "and"', () => {
      expect(getResults(buildState({ ...fixture, filterStr: 'big and rich' }))).toEqual([40])
    })

    it('keeps an unspaced "&" from splitting into single-letter tokens', () => {
      const withRnB: Omit<Fixture, 'filterStr'> = {
        artists: [...fixture.artists, { artistId: 8, name: 'Usher', songIds: [80] }],
        songs: [...fixture.songs, { songId: 80, artistId: 8, title: 'R&B Junkie' }],
      }
      expect(getResults(buildState({ ...withRnB, filterStr: 'r&b' }))).toEqual([80])
      expect(getResults(buildState({ ...withRnB, filterStr: 'rb' }))).toEqual([80])
    })

    it('matches across straight and curly apostrophes', () => {
      expect(getResults(buildState({ ...fixture, filterStr: 'i’m' }))).toEqual([60])
    })

    it('matches unaccented queries against accented names, and vice versa', () => {
      expect(getResults(buildState({ ...fixture, filterStr: 'ros' }))).toEqual([50])
      expect(getResults(buildState({ ...fixture, filterStr: 'hoppipolla' }))).toEqual([50])
      expect(getResults(buildState({ ...fixture, filterStr: 'mráz' }))).toEqual([60])
    })

    it('matches with or without punctuation inside words', () => {
      expect(getResults(buildState({ ...fixture, filterStr: 'acdc' }))).toEqual([70])
      expect(getResults(buildState({ ...fixture, filterStr: 'ac/dc' }))).toEqual([70])
    })
  })

  it('applies the starred filter after ranking', () => {
    const result = getResults(buildState({
      ...libraryFixture,
      filterStr: 'beatles',
      filterStarred: true,
      starredSongs: [12],
    }))
    expect(result).toEqual([12])
  })
})

describe('language filter and sort', () => {
  const nl = { artistId: 4, name: 'Doe Maar', songIds: [40, 41] }
  const es = { artistId: 5, name: 'Alaska', songIds: [50] }

  const tagged = [
    ...songs.map(s => s.songId === 11 ? { ...s, language: 'English' } : s),
    { songId: 40, artistId: 4, title: 'De Bom', language: 'Nederlands' },
    { songId: 41, artistId: 4, title: 'Belle Hélène', language: 'Nederlands' },
    { songId: 50, artistId: 5, title: 'A Quién Le Importa', language: 'Español' },
  ]

  const fixture: Fixture = { artists: [beatles, stones, queen, nl, es], songs: tagged }
  const results = (f: Partial<Fixture>) => getResults(buildState({ ...fixture, ...f }))

  it('leaves results untouched with no language filter or sort', () => {
    expect(results({})).toEqual(tagged.map(s => s.songId))
  })

  it('filters to one language', () => {
    expect(results({ filterLanguage: 'Nederlands' })).toEqual([40, 41])
  })

  it('filters to songs with no language', () => {
    expect(results({ filterLanguage: '' })).toEqual([10, 12, 20, 21, 30])
  })

  it('combines with search text', () => {
    expect(results({ filterLanguage: 'Nederlands', filterStr: 'bom' })).toEqual([40])
    expect(results({ filterLanguage: 'Español', filterStr: 'bom' })).toEqual([])
  })

  it('combines with the starred filter', () => {
    expect(results({ filterLanguage: 'Nederlands', filterStarred: true, starredSongs: [41, 50] })).toEqual([41])
  })

  it('sorts by language A-Z, unspecified last, then artist and title', () => {
    expect(results({ sortByLanguage: true })).toEqual([
      11, // English
      50, // Español
      41, 40, // Nederlands: Belle Hélène, De Bom
      30, 10, 12, 20, 21, // unspecified: Queen, The Beatles..., The Rolling Stones...
    ])
  })

  it('keeps search ranking within each language', () => {
    const ranked = results({ filterStr: 'yesterday' })
    const sorted = results({ filterStr: 'yesterday', sortByLanguage: true })

    expect(sorted[0]).toBe(11) // English first
    expect(sorted.slice(1)).toEqual(ranked.filter(id => id !== 11))
  })

  it('sorts a filtered language', () => {
    expect(results({ filterLanguage: 'Nederlands', sortByLanguage: true })).toEqual([41, 40])
  })
})

describe('artist list under a language filter', () => {
  const nl = { artistId: 4, name: 'Doe Maar', songIds: [40, 41] }
  const abba = { artistId: 6, name: 'ABBA', songIds: [60, 61] }
  const fixture: Fixture = {
    artists: [abba, beatles, nl],
    songs: [
      ...songs.filter(s => s.artistId === 1).map(s => s.songId === 11 ? { ...s, language: 'English' } : s),
      { songId: 40, artistId: 4, title: 'De Bom', language: 'Nederlands' },
      { songId: 41, artistId: 4, title: 'Belle Hélène', language: 'Nederlands' },
      { songId: 60, artistId: 6, title: 'Waterloo', language: 'English' },
      { songId: 61, artistId: 6, title: 'Dancing Queen', language: 'English' },
    ],
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const visible = (filterLanguage: string | null) => getVisibleArtists(buildState({ ...fixture, filterLanguage }) as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const alpha = (filterLanguage: string | null) => getAlphaPickerMap(buildState({ ...fixture, filterLanguage }) as any)

  it('is the full artist list with no language filter', () => {
    const state = buildState(fixture)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getVisibleArtists(state as any)).toBe(state.artists)
  })

  it('keeps only artists with songs in the language, holding just those songs', () => {
    const { result, entities } = visible('English')
    expect(result).toEqual([6, 1])
    expect(entities[6].songIds).toEqual([60, 61])
    expect(entities[1].songIds).toEqual([11])
    expect(entities[1].name).toBe('The Beatles')
  })

  it('narrows to songs with no language', () => {
    const { result, entities } = visible('')
    expect(result).toEqual([1])
    expect(entities[1].songIds).toEqual([10, 12])
  })

  it('points the alpha picker at the filtered rows', () => {
    expect(alpha(null)).toMatchObject({ A: 0, T: 1 })
    expect(alpha('Nederlands')).toEqual({ '#': 0, 'D': 0 })
  })
})

describe('Chinese artists in the A-Z index', () => {
  // server order: by code point, so every Han name comes after Z
  const names = ['ABBA', 'BEYOND', 'Bee Gees', 'Coldplay', 'Zola', '張學友', '陳百強', '黎明']
  const artists = names.map((name, i) => ({ artistId: i + 1, name, songIds: [] as number[] }))
  const state = buildState({ artists, songs: [] })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sorted = getSortedArtists(state as any)
  const sortedNames = sorted.result.map(id => sorted.entities[id].name)

  it('files each Han name after the other artists with its pinyin initial', () => {
    expect(sortedNames).toEqual(['ABBA', 'BEYOND', 'Bee Gees', 'Coldplay', '陳百強', '黎明', 'Zola', '張學友'])
  })

  it('points the alpha picker letters at them', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getAlphaPickerMap(state as any)).toEqual({ '#': 0, 'A': 0, 'B': 1, 'C': 3, 'L': 5, 'Z': 6 })
  })

  it('reads accented initials as the server sorts them', () => {
    // server order is by name with accents and punctuation removed
    const mixed = ['ABBA', 'Édith Piaf', 'Queen', 'Zola', '張學友'].map((name, i) => ({ artistId: i + 1, name, songIds: [] as number[] }))
    const mixedState = buildState({ artists: mixed, songs: [] })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = getSortedArtists(mixedState as any)
    expect(s.result.map(id => s.entities[id].name)).toEqual(['ABBA', 'Édith Piaf', 'Queen', 'Zola', '張學友'])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getAlphaPickerMap(mixedState as any)).toEqual({ '#': 0, 'A': 0, 'E': 1, 'Q': 2, 'Z': 3 })
  })

  it('leaves a library without Han names as the server ordered it', () => {
    const latin = buildState({ artists: artists.slice(0, 5), songs: [] })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getSortedArtists(latin as any)).toBe(latin.artists)
  })
})

describe('getLanguages', () => {
  it('lists languages A-Z with counts, plus the unspecified count', () => {
    const state = buildState({
      artists: [beatles],
      songs: [
        { songId: 1, artistId: 1, title: 'a', language: 'nederlands' },
        { songId: 2, artistId: 1, title: 'b', language: 'Español' },
        { songId: 3, artistId: 1, title: 'c', language: 'English' },
        { songId: 4, artistId: 1, title: 'd', language: 'Español' },
        { songId: 5, artistId: 1, title: 'e' },
      ],
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getLanguages(state as any)).toEqual({
      languages: [
        { name: 'English', count: 1 },
        { name: 'Español', count: 2 },
        { name: 'nederlands', count: 1 },
      ],
      numUnspecified: 1,
    })
  })
})
