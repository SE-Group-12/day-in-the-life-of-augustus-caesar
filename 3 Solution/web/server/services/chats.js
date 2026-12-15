/**
 * @fileoverview Creates default conversations and removes chats beyond the chapter retention limit.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { MAX_SAVED_CHATS_PER_CHAPTER, STARTING_FAVOUR } from '../config.js'
import { getChapterDir } from '../utils/files.js'

// Saved conversations: starting a new one, and clearing out old ones.

// Delete the oldest chats once a chapter has more than MAX_SAVED_CHATS_PER_CHAPTER (keeps keepChatId)
export async function pruneOldChats(chapterId, keepChatId) {
  try {
    const chapterDir = getChapterDir(chapterId)
    const entries = await fs.readdir(chapterDir, { withFileTypes: true })
    const jsonFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    if (jsonFiles.length <= MAX_SAVED_CHATS_PER_CHAPTER) return

    const withStats = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = path.join(chapterDir, file.name)
        const stat = await fs.stat(filePath)
        return {
          chatId: file.name.replace(/\.json$/, ''),
          filePath,
          mtimeMs: stat.mtimeMs,
        }
      }),
    )

    withStats.sort((a, b) => b.mtimeMs - a.mtimeMs)
    const toRemove = withStats
      .slice(MAX_SAVED_CHATS_PER_CHAPTER)
      .filter((item) => item.chatId !== keepChatId)

    await Promise.all(toRemove.map((item) => fs.rm(item.filePath, { force: true })))
  } catch (err) {
    console.error('pruneOldChats failed:', err)
  }
}

// Create the start chat if there is no file saved yet
// startingFavour carries the player's favour over into the chat
export function createDefaultChat(chapterId, chatId, dialogue, startingFavour) {
  const introText =
    dialogue?.introSummary ||
    dialogue?.openingLine ||
    'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?'

  return {
    chatId,
    chapterId,
    favour: Number.isFinite(startingFavour) ? Math.min(100, Math.max(0, startingFavour)) : STARTING_FAVOUR,
    updatedAt: new Date().toISOString(),
    messages: [{ speaker: 'Augustus', text: introText, source: 'Historical Introduction' }],
  }
}
