import { RootState } from 'store/store'
import { ensureState } from 'redux-optimistic-ui'
import { createSelector } from '@reduxjs/toolkit'

export const FINAL_SECONDS = 15

export const isInFinalStretch = (position: number, duration: number | undefined) => {
  return typeof duration === 'number' && duration > 0 && duration - position <= FINAL_SECONDS
}

const getStatus = (state: RootState) => state.status
const getEntities = (state: RootState) => ensureState(state.queue).entities
const getSongs = (state: RootState) => state.songs.entities
const getIsInRoom = (state: RootState) => typeof state.user.roomId === 'number'

// queueId of the song to react to, or null while the pad should be hidden
const getReactionQueueId = createSelector(
  [getStatus, getEntities, getSongs, getIsInRoom],
  ({ isPlayerPresent, isAtQueueEnd, queueId, position }, entities, songs, isInRoom) => {
    if (!isPlayerPresent || !isInRoom || isAtQueueEnd || queueId === -1) return null

    const song = songs[entities[queueId]?.songId]
    return isInFinalStretch(position, song?.duration) ? queueId : null
  },
)

export default getReactionQueueId
