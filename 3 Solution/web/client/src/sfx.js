// Sound effects, made in the browser with the Web Audio API (no audio files to download or license).
// Every sound is short and quiet. Players can mute them with the sound button in the top bar;
// the choice is remembered.
//
// Browsers only allow sound after the player has clicked or pressed a key, so the audio engine
// starts on the first interaction. Before that, sounds are silently skipped.

const MUTED_KEY = 'augustus_sound_muted'
const MASTER_VOLUME = 0.35

let context = null
let master = null
let muted = readMuted()

/**
 * Read the player's saved sound preference from browser storage.
 *
 * @returns {boolean} True when sound effects are muted.
 */
function readMuted() {
  try {
    return localStorage.getItem(MUTED_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * Determine whether browser sound effects are currently muted.
 *
 * @returns {boolean} True when sound effects are disabled.
 */
export function isMuted() {
  return muted
}

/**
 * Update the in-memory muted state and persist it in browser storage.
 *
 * @param {boolean} value Whether sound effects should be muted.
 * @returns {void}
 */
export function setMuted(value) {
  muted = value
  try {
    localStorage.setItem(MUTED_KEY, String(value))
  } catch {
    // Ignore storage errors
  }
}

// The audio engine, created on first use. Returns null if sound can't play yet.
/**
 * Create or resume the browser audio context on demand.
 *
 * @returns {AudioContext|null} The running audio context, or null when playback is unavailable.
 */
function audio() {
  if (muted || typeof window === 'undefined') return null
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return null
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = MASTER_VOLUME
    master.connect(context.destination)
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context.state === 'running' ? context : null
}

// Start the audio engine on the player's first click or key press
if (typeof window !== 'undefined') {
  /**
   * Unlock browser audio after the player's first pointer or keyboard interaction.
   *
   * @returns {void}
   */
  const unlock = () => {
    audio()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

// One note: a waveform that fades in quickly and dies away
/**
 * Play a synthesized note through the shared master gain.
 *
 * @param {AudioContext} ctx Browser audio context.
 * @param {object} options Note settings.
 * @param {number} options.frequency Starting frequency in hertz.
 * @param {OscillatorType} [options.type='sine'] Oscillator waveform.
 * @param {number} [options.start=0] Delay before playback, in seconds.
 * @param {number} [options.length=0.2] Note duration, in seconds.
 * @param {number} [options.volume=0.5] Peak gain for the note.
 * @param {number} [options.slideTo] Optional ending frequency for a pitch glide.
 * @returns {void}
 */
function tone(ctx, { frequency, type = 'sine', start = 0, length = 0.2, volume = 0.5, slideTo }) {
  const time = ctx.currentTime + start
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, time)
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, time + length)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(volume, time + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length)
  oscillator.connect(gain).connect(master)
  oscillator.start(time)
  oscillator.stop(time + length + 0.02)
}

// A short burst of filtered noise, for drums and thuds
/**
 * Generate and play a short filtered noise burst.
 *
 * @param {AudioContext} ctx Browser audio context.
 * @param {object} options Noise settings.
 * @param {number} [options.start=0] Delay before playback, in seconds.
 * @param {number} [options.length=0.25] Noise duration, in seconds.
 * @param {number} [options.volume=0.5] Peak gain for the noise.
 * @param {number} [options.frequency=400] Low-pass filter cutoff frequency.
 * @returns {void}
 */
function noise(ctx, { start = 0, length = 0.25, volume = 0.5, frequency = 400 }) {
  const time = ctx.currentTime + start
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = frequency
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, time)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length)
  source.connect(filter).connect(gain).connect(master)
  source.start(time)
}

// Augustus "speaking": a soft, low blip for each few letters as his words type out
let lastBlip = 0
/**
 * Play a throttled Augustus voice blip for typed dialogue.
 *
 * @returns {void}
 */
export function playVoiceBlip() {
  const ctx = audio()
  if (!ctx) return
  // Never more than about 14 blips a second, however fast the text types
  if (ctx.currentTime - lastBlip < 0.07) return
  lastBlip = ctx.currentTime
  tone(ctx, { frequency: 150 + Math.random() * 30, type: 'triangle', length: 0.06, volume: 0.22 })
}

// Favour went up: two rising bell notes
/**
 * Play the ascending sound used when favour increases.
 *
 * @returns {void}
 */
export function playFavourUp() {
  const ctx = audio()
  if (!ctx) return
  tone(ctx, { frequency: 659, length: 0.35, volume: 0.35 })
  tone(ctx, { frequency: 988, start: 0.09, length: 0.5, volume: 0.3 })
}

// Favour went down: a low falling note with a dull thud
/**
 * Play the falling sound used when favour decreases.
 *
 * @returns {void}
 */
export function playFavourDown() {
  const ctx = audio()
  if (!ctx) return
  tone(ctx, { frequency: 220, slideTo: 140, type: 'triangle', length: 0.4, volume: 0.4 })
  noise(ctx, { length: 0.18, volume: 0.25, frequency: 250 })
}

// A new entry in the Annals: a coin landing
/**
 * Play a metallic coin sound for a newly unlocked Annals entry.
 *
 * @returns {void}
 */
export function playCoin() {
  const ctx = audio()
  if (!ctx) return
  tone(ctx, { frequency: 1568, type: 'square', length: 0.08, volume: 0.08 })
  tone(ctx, { frequency: 2093, start: 0.07, length: 0.45, volume: 0.18 })
  tone(ctx, { frequency: 3136, start: 0.07, length: 0.3, volume: 0.06 })
}

// A new chapter: a short brass-like call
/**
 * Play a short brass-like transition sound for a new chapter.
 *
 * @returns {void}
 */
export function playChapter() {
  const ctx = audio()
  if (!ctx) return
  const notes = [392, 523, 659]
  notes.forEach((frequency, index) => {
    tone(ctx, { frequency, type: 'sawtooth', start: index * 0.16, length: 0.5, volume: 0.09 })
    tone(ctx, { frequency, start: index * 0.16, length: 0.6, volume: 0.15 })
  })
}

// The end of the story: a fanfare, a gentle close, or the drums of exile
/**
 * Play the ending sound associated with the player's final favour outcome.
 *
 * @param {'exile'|'citizen'|'friend'} endingId Ending identifier.
 * @returns {void}
 */
export function playEnding(endingId) {
  const ctx = audio()
  if (!ctx) return
  if (endingId === 'exile') {
    ;[0, 0.45, 0.9].forEach((start) => {
      noise(ctx, { start, length: 0.5, volume: 0.6, frequency: 180 })
      tone(ctx, { frequency: 70, slideTo: 45, start, length: 0.5, volume: 0.5 })
    })
    return
  }
  const notes = endingId === 'friend' ? [523, 659, 784, 1047] : [392, 494, 587]
  notes.forEach((frequency, index) => {
    tone(ctx, { frequency, type: 'sawtooth', start: index * 0.18, length: 0.7, volume: 0.07 })
    tone(ctx, { frequency, start: index * 0.18, length: 0.9, volume: 0.16 })
  })
}
