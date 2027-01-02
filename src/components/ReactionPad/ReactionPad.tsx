import React, { useMemo, useRef, useState } from 'react'
import socket from 'lib/socket'
import { useAppSelector } from 'store/hooks'
import getReactionQueueId from './getReactionQueueId'
import { pickReactions } from 'shared/reactions'
import { REACTION_SEND } from 'shared/actionTypes'
import styles from './ReactionPad.css'

// keeps the DOM bounded even under heavy spamming
const MAX_GHOSTS = 40

const randomDrift = () => Math.random() * 2 - 1

interface Ghost {
  id: number
  slot: number
  emoji: string
  drift: number
}

const Pad = ({ queueId }: { queueId: number }) => {
  const emojis = useMemo(() => pickReactions(queueId), [queueId])
  const [ghosts, setGhosts] = useState<Ghost[]>([])
  const nextIdRef = useRef(0)

  const handleClick = (slot: number) => {
    const emoji = emojis[slot]
    // no ack callback since the server never replies; skipped offline so taps aren't replayed later
    if (socket.connected) socket.emit('action', { type: REACTION_SEND, payload: { emoji } })

    const ghost = { id: nextIdRef.current++, slot, emoji, drift: randomDrift() }
    setGhosts(g => [...g.slice(-(MAX_GHOSTS - 1)), ghost])
  }

  return (
    <div className={styles.container}>
      {emojis.map((emoji, slot) => (
        <div className={styles.cell} key={emoji}>
          <button
            type='button'
            className={styles.btn}
            onClick={() => handleClick(slot)}
            aria-label={`React with ${emoji}`}
          >
            {emoji}
          </button>
          {ghosts.filter(g => g.slot === slot).map(g => (
            <span
              key={g.id}
              className={styles.ghost}
              style={{ '--drift': g.drift } as React.CSSProperties}
              onAnimationEnd={() => setGhosts(gs => gs.filter(item => item.id !== g.id))}
              aria-hidden='true'
            >
              {g.emoji}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

// keyed so ghosts don't outlive the song or the pad being hidden
const ReactionPad = () => {
  const queueId = useAppSelector(getReactionQueueId)
  return queueId === null ? null : <Pad key={queueId} queueId={queueId} />
}

export default ReactionPad
