// Saving to the browser's local storage. Everything here is only a cache for speed: the server
// holds the real progress and conversations.

export const PROGRESS_KEY = 'augustus_progress'
// Set once the player has finished or skipped the how-to-play tour, so it only opens by itself once
export const TUTORIAL_KEY = 'augustus_tutorial_seen'
// Annals entries the player has already seen, so newly unlocked ones can be marked "New"
export const ANNALS_SEEN_KEY = 'augustus_annals_seen'
// The endings reached (see data/rewards.js). Kept by Restart, so rewards can be collected.
export const REWARDS_KEY = 'augustus_rewards'
// true once the player has switched off the 1 and 2 keys for suggested questions
export const SHORTCUTS_OFF_KEY = 'augustus_shortcuts_off'
// Prevent local data from being recreated after the user clears browser data.
// This restriction lasts until the current browser tab's session ends.
export const LOCAL_PERSISTENCE_DISABLED_KEY = 'augustus_local_persistence_disabled'
// This browser's visitor id: the server keeps each browser's story apart by it (R-SEC-09).
// Kept by Restart; removed by Clear my data, so the next person gets a new, empty story.
export const VISITOR_KEY = 'augustus_visitor'

// Used if the browser won't let the page save anything (storage full or blocked), so the story
// still works until the tab is closed
let memoryVisitorId = ''

/**
 * This browser's visitor id, made up the first time it's needed. It is random, says nothing
 * about the person, and is only used to tell browsers' stories apart.
 *
 * @returns {string} 32 random hexadecimal characters.
 */
export function getVisitorId() {
  try {
    const saved = localStorage.getItem(VISITOR_KEY)
    if (saved && /^[a-f0-9]{32}$/.test(saved)) return saved
  } catch {
    // Storage unavailable: fall back to memory below
  }
  if (!memoryVisitorId) memoryVisitorId = crypto.randomUUID().replaceAll('-', '')
  try {
    localStorage.setItem(VISITOR_KEY, memoryVisitorId)
  } catch {
    // Storage full or blocked: the id lasts until the tab is closed
  }
  return memoryVisitorId
}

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
 * Remove everything this game has stored in the browser: chats, progress, rewards, and the
 * tutorial and sound settings (used by Clear my data, so the next person on a shared computer
 * starts completely fresh).
 *
 * @returns {void}
 */
export function clearEverything() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      Object.keys(storage)
        .filter((key) => key.startsWith('augustus_'))
        .forEach((key) => storage.removeItem(key))
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Remember that an ending's reward has been earned.
 *
 * @param {string} endingId The ending reached.
 * @returns {boolean} True the first time it is earned.
 */
export function saveReward(endingId) {
  const stored = readStored(REWARDS_KEY)
  const earned = Array.isArray(stored) ? stored : []
  if (earned.includes(endingId)) return false
  writeStored(REWARDS_KEY, [...earned, endingId])
  return true
}

/**
 * Remove every saved chat, progress and seen-Annals record (used by Restart).
 * The tutorial and sound settings, and the ending rewards, are kept.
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
