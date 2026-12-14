// Small helpers for picking things.

/**
 * Select a portrait without immediately repeating the current portrait.
 *
 * @param {{src: string, alt: string}[]} portraits Available portrait options.
 * @param {{src: string, alt: string}} current Currently displayed portrait.
 * @returns {{src: string, alt: string}|undefined} The selected portrait.
 */
export function pickPortrait(portraits, current) {
  const options = portraits.filter((portrait) => portrait !== current)
  return options[Math.floor(Math.random() * options.length)]
}

/**
 * Produce a stable numeric hash, so the suggested questions look shuffled but don't change
 * between re-renders.
 *
 * @param {string} text Text to hash.
 * @returns {number} Unsigned stable hash value.
 */
export function hashString(text) {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return hash >>> 0
}
