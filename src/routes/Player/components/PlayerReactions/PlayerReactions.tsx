import React, { useEffect, useRef, useState } from 'react'
import socket from 'lib/socket'
import { REACTION } from 'shared/actionTypes'
import { getReactionCategory } from 'shared/reactions'
import { playReactionSound, playSpicySound, preloadSpicySounds, unlockReactionSound } from './reactionSound'
import { SPICY_SOUNDS, getSpicySoundPath } from './spicySounds'
import styles from './PlayerReactions.css'

interface Floater {
  id: number
  emoji: string
  left: number
  duration: number
  sway: number
  size: number
}

interface PlayerReactionsProps {
  height: number
  isSoundEnabled: boolean
  isSpicy: boolean
  volume: number
}

const PlayerReactions = ({ height, isSoundEnabled, isSpicy, volume }: PlayerReactionsProps) => {
  const [floaters, setFloaters] = useState<Floater[]>([])
  const nextIdRef = useRef(0)

  useEffect(() => {
    const handler = ({ type, payload }: { type: string, payload?: { emoji?: string } }) => {
      if (type !== REACTION || typeof payload?.emoji !== 'string') return

      const category = getReactionCategory(payload.emoji)
      if (!category) return

      setFloaters(f => [...f, {
        id: nextIdRef.current++,
        emoji: payload.emoji,
        left: 4 + Math.random() * 92,
        duration: 2.6 + Math.random() * 1.4,
        sway: (Math.random() * 2 - 1),
        size: 0.8 + Math.random() * 0.4,
      }])

      if (!isSoundEnabled) return

      const clip = isSpicy ? getSpicySoundPath(payload.emoji) : undefined
      if (clip) playSpicySound(payload.emoji, clip, volume)
      else playReactionSound(category, volume)
    }

    socket.on('action', handler)
    return () => {
      socket.off('action', handler)
    }
  }, [isSoundEnabled, isSpicy, volume])

  // fetch clips up front so the first reactions aren't late
  useEffect(() => {
    if (isSoundEnabled && isSpicy) {
      preloadSpicySounds(Object.keys(SPICY_SOUNDS).map(e => getSpicySoundPath(e)!))
    }
  }, [isSoundEnabled, isSpicy])

  useEffect(() => {
    if (!isSoundEnabled) return
    window.addEventListener('pointerdown', unlockReactionSound)
    window.addEventListener('keydown', unlockReactionSound)
    unlockReactionSound()

    return () => {
      window.removeEventListener('pointerdown', unlockReactionSound)
      window.removeEventListener('keydown', unlockReactionSound)
    }
  }, [isSoundEnabled])

  return (
    <div
      className={styles.container}
      style={{ height, '--rise': `${-Math.round(height * 0.7)}px`, '--emoji-size': `${Math.round(height * 0.075)}px` } as React.CSSProperties}
      aria-hidden='true'
    >
      {floaters.map(f => (
        <div
          key={f.id}
          className={styles.floater}
          style={{ 'left': `${f.left}%`, 'animationDuration': `${f.duration}s`, '--size': f.size } as React.CSSProperties}
          onAnimationEnd={() => setFloaters(fs => fs.filter(item => item.id !== f.id))}
        >
          <span className={styles.emoji} style={{ '--sway': f.sway } as React.CSSProperties}>
            {f.emoji}
          </span>
        </div>
      ))}
    </div>
  )
}

export default PlayerReactions
