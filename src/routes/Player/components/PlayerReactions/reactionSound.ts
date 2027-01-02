import type { ReactionCategory } from 'shared/reactions'

// spam shouldn't become noise
const MIN_GAP_MS = 70

let ctx: AudioContext | null = null
let lastAt = 0

const getContext = () => {
  if (!ctx && typeof AudioContext !== 'undefined') ctx = new AudioContext()
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

// [start Hz, end Hz, duration s, waveform]
const VOICES: Record<ReactionCategory, [number, number, number, OscillatorType]> = {
  positive: [660, 1320, 0.18, 'sine'], // bright rising chime
  negative: [300, 140, 0.25, 'triangle'], // deflating "womp"
  funny: [420, 900, 0.22, 'square'], // cartoon boing
}

export const playReactionSound = (category: ReactionCategory, volume = 1) => {
  if (volume <= 0) return

  const now = performance.now()
  if (now - lastAt < MIN_GAP_MS) return
  lastAt = now

  const ac = getContext()
  if (!ac || ac.state !== 'running') return

  const [from, to, dur, type] = VOICES[category]
  const jitter = 1 + (Math.random() - 0.5) * 0.12
  const t = ac.currentTime
  const osc = ac.createOscillator()
  const gain = ac.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(from * jitter, t)
  osc.frequency.exponentialRampToValueAtTime(to * jitter, t + dur)

  if (category === 'funny') {
    // wobble
    const lfo = ac.createOscillator()
    const lfoGain = ac.createGain()
    lfo.frequency.value = 18
    lfoGain.gain.value = 40
    lfo.connect(lfoGain).connect(osc.frequency)
    lfo.start(t)
    lfo.stop(t + dur)
  }

  const peak = (type === 'square' ? 0.04 : 0.12) * Math.min(1, volume)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)

  osc.connect(gain).connect(ac.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

// called on user gestures so later sounds aren't blocked by autoplay policy
export const unlockReactionSound = getContext

// clips are seconds long, so cap overlap to keep spam listenable
const MAX_SPICY_VOICES = 4
const SPICY_GAP_MS = 100

const buffers = new Map<string, Promise<AudioBuffer | null>>()
const voices: { emoji: string, src: AudioBufferSourceNode }[] = []
let lastSpicyAt = 0

const loadBuffer = (ac: AudioContext, rel: string) => {
  if (!buffers.has(rel)) {
    const url = new URL(rel, document.baseURI).href
    buffers.set(rel, fetch(url)
      .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.statusText)))
      .then(data => ac.decodeAudioData(data))
      .catch((): null => {
        buffers.delete(rel) // allow a retry later
        return null
      }))
  }

  return buffers.get(rel)
}

export const preloadSpicySounds = (paths: string[]) => {
  const ac = getContext()
  if (ac) paths.forEach(rel => loadBuffer(ac, rel))
}

const stopVoice = (i: number) => {
  const [{ src }] = voices.splice(i, 1)
  try {
    src.stop()
  } catch { /* already stopped */ }
}

export const playSpicySound = async (emoji: string, rel: string, volume = 1) => {
  if (volume <= 0) return

  const now = performance.now()
  if (now - lastSpicyAt < SPICY_GAP_MS) return
  lastSpicyAt = now

  const ac = getContext()
  if (!ac) return

  const buffer = await loadBuffer(ac, rel)
  if (!buffer || ac.state !== 'running') return

  // a repeat restarts its own clip; otherwise the oldest yields
  const same = voices.findIndex(v => v.emoji === emoji)
  if (same !== -1) stopVoice(same)
  while (voices.length >= MAX_SPICY_VOICES) stopVoice(0)

  const src = ac.createBufferSource()
  const gain = ac.createGain()
  src.buffer = buffer
  gain.gain.value = 0.6 * Math.min(1, volume)
  src.connect(gain).connect(ac.destination)

  const voice = { emoji, src }
  voices.push(voice)
  src.onended = () => {
    const i = voices.indexOf(voice)
    if (i !== -1) voices.splice(i, 1)
  }
  src.start()
}
