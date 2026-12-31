import React, { useState, useRef } from 'react'
import clsx from 'clsx'
import { useAppDispatch, useAppSelector } from 'store/hooks'
import {
  setFilterStr,
  resetFilterStr,
  toggleFilterStarred,
  setFilterLanguage,
  setSortByLanguage,
  LANGUAGE_UNSPECIFIED,
} from '../../modules/library'
import getLanguages from '../../selectors/getLanguages'
import Button from 'components/Button/Button'
import styles from './LibraryHeader.css'

const LibraryHeader = () => {
  const dispatch = useAppDispatch()
  const { filterStr, filterStarred, filterLanguage, sortByLanguage } = useAppSelector(state => state.library)
  const { languages, numUnspecified } = useAppSelector(getLanguages)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(filterStr)

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setValue(event.target.value)
    dispatch(setFilterStr(event.target.value))
  }

  const clearSearch = () => {
    setValue('')
    dispatch(resetFilterStr())
  }

  const handleMagnifierClick = () => {
    if (value.trim()) clearSearch()
    else searchInputRef.current?.focus()
  }

  // select values are option indexes, since any string could be a language
  const languageOptions: { value: string | null, label: string }[] = [
    { value: null, label: 'All languages' },
    ...languages.map(({ name, count }) => ({ value: name, label: `${name} (${count})` })),
    ...(numUnspecified ? [{ value: LANGUAGE_UNSPECIFIED, label: `Unspecified (${numUnspecified})` }] : []),
  ]
  const languageIdx = languageOptions.findIndex(o => o.value === filterLanguage)

  const handleLanguageChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    dispatch(setFilterLanguage(languageOptions[Number(event.target.value)]?.value ?? null))
  }

  // only libraries with language metadata get the extra row
  const showLanguageRow = languages.length > 0 || filterLanguage !== null || sortByLanguage

  return (
    <>
      <div className={styles.container}>
        <Button
          className={clsx(styles.btnMagnifier, filterStr && styles.active)}
          icon='MAGNIFIER'
          onClick={handleMagnifierClick}
          aria-label={value.trim() ? 'Clear Search' : 'Search'}
        />
        <input
          type='search'
          className={styles.searchInput}
          placeholder='Search'
          value={value}
          onChange={handleChange}
          ref={searchInputRef}
        />
        {filterStr && (
          <Button
            icon='CLEAR'
            onClick={clearSearch}
            className={clsx(styles.btnClear, styles.active)}
            aria-label='Clear Search'
          />
        )}
        <Button
          className={clsx(styles.btnStar, filterStarred && styles.active)}
          icon='BOOKMARK'
          onClick={() => dispatch(toggleFilterStarred())}
          aria-label='Bookmarked Only'
          aria-pressed={filterStarred}
        />
      </div>
      {showLanguageRow && (
        <div className={styles.languageRow}>
          <select
            className={clsx(styles.languageSelect, filterLanguage !== null && styles.active)}
            value={languageIdx === -1 ? 0 : languageIdx}
            onChange={handleLanguageChange}
            aria-label='Filter by language'
          >
            {languageOptions.map((o, i) => <option key={o.value ?? '*all*'} value={i}>{o.label}</option>)}
          </select>
          <select
            className={clsx(styles.languageSelect, sortByLanguage && styles.active)}
            value={sortByLanguage ? 'language' : 'default'}
            onChange={e => dispatch(setSortByLanguage(e.target.value === 'language'))}
            aria-label='Sort order'
          >
            <option value='default'>Default order</option>
            <option value='language'>Language (A-Z)</option>
          </select>
        </div>
      )}
    </>
  )
}

export default LibraryHeader
