/**
 * @fileoverview Defines endpoints for listing, loading, and deleting the current visitor's chats.
 */
import express from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { STARTING_FAVOUR } from '../config.js'
import { getChapterDir, getChatFilePath, isSafeId, readJsonFile } from '../utils/files.js'

// Saved conversations in a chapter: list them, load one, delete one or delete them all.
// Deleting a chat only removes the conversation log; the player's progress is kept.

const router = express.Router()

// List all chats for each chapter Id
router.get('/chats/:chapterId', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const chapterDir = getChapterDir(chapterId)
    const entries = await fs.readdir(chapterDir, { withFileTypes: true })
    const jsonFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))

    const chats = await Promise.all(
      jsonFiles.map(async (file) => {
        const chat = await readJsonFile(path.join(chapterDir, file.name))
        const firstPlayerMsg = Array.isArray(chat.messages)
          ? chat.messages.find((m) => m.speaker === 'You')
          : null

        return {
          chatId: chat.chatId || file.name.replace(/\.json$/, ''),
          chapterId: chat.chapterId || chapterId,
          title: firstPlayerMsg?.text || 'New conversation',
          favour: typeof chat.favour === 'number' ? chat.favour : STARTING_FAVOUR,
          messageCount: Array.isArray(chat.messages) ? chat.messages.length : 0,
          updatedAt: chat.updatedAt || null,
        }
      }),
    )

    chats.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return res.json({ chats })
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.json({ chats: [] })
    }
    console.error('GET /api/chats/:chapterId failed:', err)
    return res.status(500).json({ error: 'Failed to list chats' })
  }
})

// Load a saved chapter's chat
router.get('/chats/:chapterId/:chatId', async (req, res) => {
  const { chapterId, chatId } = req.params

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalud chapterId or chatId ' })
  }

  try {
    const chat = await readJsonFile(getChatFilePath(chapterId, chatId))
    return res.json(chat)
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Chat not found' })
    }
    return res.status(500).json({ error: 'Failed to load chat' })
  }
})

// Restart a chapter's chat by deleting its saved history
router.delete('/chats/:chapterId/:chatId', async (req, res) => {
  const { chapterId, chatId } = req.params

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalid chapterId or chatId' })
  }

  try {
    await fs.rm(getChatFilePath(chapterId, chatId), { force: true })
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/chats failed:', err)
    return res.status(500).json({ error: 'Failed to restart chat' })
  }
})

// Delete all chats for a chapter
router.delete('/chats/:chapterId', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const chapterDir = getChapterDir(chapterId)
    await fs.rm(chapterDir, { recursive: true, force: true })
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/chats/:chapterId failed:', err)
    return res.status(500).json({ error: 'Failed to delete conversations' })
  }
})

export default router
