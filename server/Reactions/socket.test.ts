import { describe, expect, it, vi } from 'vitest'
import handlers, { BURST, PER_SEC, takeToken } from './socket.js'
import { REACTION, REACTION_SEND } from '../../shared/actionTypes.js'

const peer = (roomId: number | null, isPlayer: boolean) => ({
  user: { roomId },
  _lastPlayerStatus: isPlayer ? {} : null,
  emit: vi.fn(),
})

const setup = (senderRoomId: number | null = 1) => {
  const player = peer(1, true)
  const phone = peer(1, false)
  const otherRoomPlayer = peer(2, true)
  const sock = {
    user: { roomId: senderRoomId },
    server: { of: () => ({ sockets: new Map(Object.entries({ player, phone, otherRoomPlayer })) }) },
  }

  return { sock, player, phone, otherRoomPlayer }
}

describe('REACTION_SEND', () => {
  it('relays a known emoji to players in the sender\'s room only', () => {
    const { sock, player, phone, otherRoomPlayer } = setup()
    handlers[REACTION_SEND](sock, { payload: { emoji: '🔥' } })

    expect(player.emit).toHaveBeenCalledWith('action', { type: REACTION, payload: { emoji: '🔥' } })
    expect(phone.emit).not.toHaveBeenCalled()
    expect(otherRoomPlayer.emit).not.toHaveBeenCalled()
  })

  it('drops unknown emoji and room-less users', () => {
    const a = setup()
    handlers[REACTION_SEND](a.sock, { payload: { emoji: '<b>' } })
    handlers[REACTION_SEND](a.sock, { payload: null })
    expect(a.player.emit).not.toHaveBeenCalled()

    const b = setup(null)
    handlers[REACTION_SEND](b.sock, { payload: { emoji: '🔥' } })
    expect(b.player.emit).not.toHaveBeenCalled()
  })

  it('delivers every tap at fast human speed', () => {
    vi.useFakeTimers()
    const { sock, player } = setup()

    // 20 taps/sec for 10 sec
    for (let i = 0; i < 200; i++) {
      handlers[REACTION_SEND](sock, { payload: { emoji: '🔥' } })
      vi.advanceTimersByTime(50)
    }

    expect(player.emit).toHaveBeenCalledTimes(200)
    vi.useRealTimers()
  })

  it('cuts off a scripted flood', () => {
    const { sock, player } = setup()
    for (let i = 0; i < BURST + 5; i++) handlers[REACTION_SEND](sock, { payload: { emoji: '🔥' } })

    expect(player.emit).toHaveBeenCalledTimes(BURST)
  })
})

describe('takeToken', () => {
  it('allows a burst then refills over time', () => {
    const sock = {} as Record<string, unknown>
    const t = 1_000_000

    for (let i = 0; i < BURST; i++) expect(takeToken(sock, t)).toBe(true)
    expect(takeToken(sock, t)).toBe(false)
    expect(takeToken(sock, t + 1000 / PER_SEC)).toBe(true)
    expect(takeToken(sock, t + 1000 / PER_SEC)).toBe(false)
  })
})
