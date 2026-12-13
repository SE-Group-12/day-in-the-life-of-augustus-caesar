// Saving to the browser's local storage. Everything here is only a cache for speed: the server
// holds the real progress and conversations.

export const PROGRESS_KEY = 'augustus_progress'
// Set once the player has finished or skipped the how-to-play tour, so it only opens by itself once
export const TUTORIAL_KEY = 'augustus_tutorial_seen'
// Annals entries the player has already seen, so newly unlocked ones can be marked "New"
export const ANNALS_SEEN_KEY = 'augustus_annals_seen'
// Prevent local data from being recreated after the user clears browser data.
// This restriction lasts until the current browser tab's session ends.
export const LOCAL_PERSISTENCE_DISABLED_KEY = 'augustus_local_persistence_disabled'

/**
 * Generate the browser-storage key for a chapter's active chat.
 *
 * @param {string} chapterId Chapter identifier.
 * @returns {string} The active-chat storage key.
 */
export function activeChatKey(chapterId) {
  return `augustus_active_chat_${chapterId}`
}

/**
 * Generate the browser-storage key for a chapter conversation cache.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {string} The conversation cache key.
 */
export function cacheKey(chapterId, chatId) {
  return `augustus_chat_${chapterId}_${chatId}`
}

/**
 * Safely read and parse a JSON value from browser local storage.
 *
 * @param {string} key Local-storage key.
 * @returns {*} Parsed value, or null when unavailable or invalid.
 */
export function readStored(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/**
 * Safely serialize and write a value to browser local storage.
 *
 * @param {string} key Local-storage key.
 * @param {*} data Value to store.
 * @returns {void}
 */
export function writeStored(key, data) {
  try {
    if (sessionStorage.getItem(LOCAL_PERSISTENCE_DISABLED_KEY) === '1') {
      return
    }

    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

/**
 * Read one cached chapter conversation.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {*} Cached conversation, or null when unavailable.
 */
export const readCachedChat = (chapterId, chatId) => readStored(cacheKey(chapterId, chatId))

/**
 * Write one chapter conversation into the browser cache.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @param {*} data Conversation cache value.
 * @returns {void}
 */
export const writeCachedChat = (chapterId, chatId, data) => writeStored(cacheKey(chapterId, chatId), data)

/**
 * Remove a cached conversation from browser local storage.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {void}
 */
export function removeCachedChat(chapterId, chatId) {
  try {
    localStorage.removeItem(cacheKey(chapterId, chatId))
  } catch {
    // Ignore storage errors
  }
}

/**
 * Remove every saved chat, progress and seen-Annals record (used by Restart).
 * The tutorial and sound settings are kept.
 *
 * @returns {void}
 */
export function clearSavedGame() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('augustus_chat_') || key.startsWith('augustus_active_chat_'))
      .forEach((key) => localStorage.removeItem(key))
    localStorage.removeItem(PROGRESS_KEY)
    localStorage.removeItem(ANNALS_SEEN_KEY)
  } catch {
    // Ignore storage errors
  }
}
