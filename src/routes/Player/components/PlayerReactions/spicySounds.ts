// served from assets/sfx; clips are trimmed and loudness-matched
export const SPICY_SOUNDS: Record<string, string> = {
  '😂': 'laugh-track',
  '🤣': 'curb-your-enthusiasm',
  '🤪': 'rerorero',
  '🙈': 'nope',
  '🤡': 'benny-hill',
  '🐊': 'dinosaur-scream',
  '🎺': 'sad-trombone',
  '💀': 'you-died',
  '🤖': 'dial-up',
  '🤮': 'augghh',
  '💩': 'fart',
  '👻': 'x-files',
  '🐔': 'goat-scream',
  '🥸': 'bad-to-the-bone',
  '🫠': 'windows-xp-shutdown',
  '👽': 'among-us-sus',
  '🦆': 'quack',
  '🐸': 'huh',
  '🤓': 'pretty-good',
  '🦄': 'heavenly',
  '❗': 'mgs-alert',
  '🔔': 'taco-bell-bong',
  '🐶': 'doge-bonk',
  '😬': 'crickets',
  '🙉': 'bruh',
  '🥴': 'price-is-right-lose',
  '🫣': 'dun-dun-dunnn',
  '🍅': 'wasted',
  '🤨': 'ayo-wtf',
  '😵': 'roblox-oof',
  '🔥': 'mlg-air-horn',
  '😍': 'romantic',
  '👏': 'applause',
  '🙌': 'whip',
  '🤩': 'anime-wow',
  '🤑': 'cash-register',
}

export const getSpicySoundPath = (emoji: string) => {
  const slug = SPICY_SOUNDS[emoji]
  return slug ? `assets/sfx/${slug}.mp3` : undefined
}
