import { chapters, initialMessages } from '../data/chapters'
import annalsEntries from '../data/annalsEntries'
import { PROGRESS_KEY, readCachedChat, readStored, writeStored } from './storage'

// The player's progress as the page remembers it between visits.

export const DEFAULT_CHAT_ID = 'chat_1'

// Replies that don't answer a question (small talk, a refusal, or Augustus asking what the player
// meant). They don't count towards a chapter's questions. Must match NOT_QUESTION_TOPICS on the server.
export const NOT_QUESTION_TOPICS = new Set(['refusal', 'small-talk', 'clarify'])

/**
 * Whether a player's message was a question (it counts towards the chapter).
 *
 * @param {{speaker: string, topicId?: string}} message A chat message.
 * @returns {boolean} True for the player's questions.
 */
export const isQuestion = (message) => message.speaker === 'You' && !NOT_QUESTION_TOPICS.has(message.topicId)

/**
 * Create a unique identifier for a newly started conversation.
 *
 * @returns {string} The generated chat identifier.
 */
export function createNewChatId() {
  return `chat_${Date.now()}`
}

/**
 * Read and normalize saved player progress.
 *
 * @returns {{chapterIndex: number, unlockedChapters: number[], skippedChapters: number[], chapterProgress: object, favour: number|null}} Saved and defaulted progress.
 */
export function readProgress() {
  const progress = readStored(PROGRESS_KEY)
  /**
   * Clamp a saved chapter index to the available chapter range.
   *
   * @param {*} value Candidate chapter index.
   * @returns {number} Clamped chapter index.
   */
  const clampIndex = (value) => Math.min(Math.max(value, 0), chapters.length - 1)
  const chapterIndex = clampIndex(Number.isInteger(progress?.chapterIndex) ? progress.chapterIndex : 0)
  const savedMax = Number.isInteger(progress?.maxChapterIndex) ? progress.maxChapterIndex : 0
  const unlockedChapters = Array.isArray(progress?.unlockedChapters)
    ? progress.unlockedChapters
    : Array.from({ length: clampIndex(Math.max(chapterIndex, savedMax)) + 1 }, (_, index) => index)
  return {
    chapterIndex,
    unlockedChapters,
    skippedChapters: Array.isArray(progress?.skippedChapters) ? progress.skippedChapters : [],
    chapterProgress:
      progress?.chapterProgress && typeof progress.chapterProgress === 'object' ? progress.chapterProgress : {},
    favour: typeof progress?.favour === 'number' ? progress.favour : null,
  }
}

/**
 * Merge partial progress changes into browser storage.
 *
 * @param {object} changes Progress fields to update.
 * @returns {void}
 */
export function saveProgress(changes) {
  writeStored(PROGRESS_KEY, { ...readProgress(), ...changes })
}

/**
 * Validate and normalize a server-provided list of chapter indexes.
 *
 * @param {*} list Candidate chapter index list.
 * @returns {number[]|null} Valid chapter indexes, or null for invalid input.
 */
export const cleanChapterList = (list) =>
  Array.isArray(list) ? list.filter((i) => Number.isInteger(i) && chapters[i]) : null

/**
 * Resolve the messages and speech state for a cached chat.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {{messages: object[], speech: string, favour: number|undefined}} Cached chat state.
 */
export function chatStateFor(chapterId, chatId) {
  const cachedChat = readCachedChat(chapterId, chatId)
  const messages =
    Array.isArray(cachedChat?.messages) && cachedChat.messages.length > 0 ? cachedChat.messages : initialMessages
  const lastAugustus = [...messages].reverse().find((message) => message.speaker === 'Augustus')
  return { messages, speech: lastAugustus?.text || initialMessages[0].text, favour: cachedChat?.favour }
}

/**
 * Return Annals entry identifiers revealed by the supplied dialogue topics.
 *
 * @param {Set<string>} askedTopics Dialogue topic identifiers asked during the game.
 * @returns {string[]} Identifiers of newly or previously revealed Annals entries.
 */
export const unlockedEntryIds = (askedTopics) =>
  annalsEntries
    .filter((entry) => entry.unlockedBy.some((topicId) => askedTopics.has(topicId)))
    .map((entry) => entry.id)
