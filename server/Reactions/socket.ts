import { getReactionCategory } from '../../shared/reactions.js'
import { REACTION, REACTION_SEND } from '../../shared/actionTypes.js'

// token bucket per socket: set above human tapping speed so only scripted floods are cut
export const BURST = 60
export const PER_SEC = 30

export const takeToken = (sock, now = Date.now()) => {
  const bucket = sock._reactionBucket ?? { tokens: BURST, last: now }
  bucket.tokens = Math.min(BURST, bucket.tokens + ((now - bucket.last) / 1000) * PER_SEC)
  bucket.last = now
  sock._reactionBucket = bucket

  if (bucket.tokens < 1) return false
  bucket.tokens -= 1
  return true
}

const ACTION_HANDLERS = {
  [REACTION_SEND]: (sock, { payload }) => {
    const emoji = payload?.emoji

    if (typeof sock.user.roomId !== 'number') return
    if (typeof emoji !== 'string' || !getReactionCategory(emoji)) return
    if (!takeToken(sock)) return

    // only players display reactions, so don't fan out to every phone
    for (const s of sock.server.of('/').sockets.values()) {
      if (s.user?.roomId === sock.user.roomId && s._lastPlayerStatus) {
        s.emit('action', { type: REACTION, payload: { emoji } })
      }
    }
  },
}

export default ACTION_HANDLERS
