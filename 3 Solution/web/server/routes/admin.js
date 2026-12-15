/**
 * @fileoverview Defines authenticated staff endpoints for reviewing and removing saved chats.
 */
import express from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { CHAPTER_IDS } from '../config.js'
import { adminLoginLimiter, requireAdmin } from '../middleware/adminAuth.js'
import { getChapterDir, getChatFilePath, isSafeId, readJsonFile, writeJSONFileSecure } from '../utils/files.js'
import { isValidVisitorKey, listVisitorKeys, runAsVisitor } from '../utils/visitor.js'

// The staff page (R-SEC-10): authorised staff can read every saved conversation and delete a
// whole conversation, or a single question and Augustus' answer to it, when it holds something
// inappropriate, personal or out of date. Everything else is kept.
//
// Deleting here only changes the conversation logs. The player's favour and chapter progress are
// left alone, so a visitor's game isn't broken by a tidy-up.
//
// Each browser's chats are kept apart (see utils/visitor.js), so every chat here also names its
// visitor: the anonymous folder name, never anything that could identify the person.

const router = express.Router()
router.use('/admin', adminLoginLimiter, requireAdmin)

// Check the password (the page calls this when staff sign in)
router.get('/admin/check', (req, res) => res.json({ ok: true }))

// Every visitor's saved conversations in every chapter, newest first
router.get('/admin/chats', async (req, res) => {
  try {
    const chats = []
    for (const visitor of await listVisitorKeys()) {
      await runAsVisitor(visitor, () => listVisitorChats(visitor, chats))
    }
    chats.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return res.json({ chats })
  } catch (err) {
    console.error('GET /api/admin/chats failed:', err)
    return res.status(500).json({ error: 'Failed to list chats' })
  }
})

// Add one visitor's chats to the list
async function listVisitorChats(visitor, chats) {
  for (const chapterId of CHAPTER_IDS) {
    let names = []
    try {
      names = (await fs.readdir(getChapterDir(chapterId))).filter((name) => name.endsWith('.json'))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
    for (const name of names) {
      const chat = await readJsonFile(path.join(getChapterDir(chapterId), name)).catch(() => null)
      if (!chat) continue
      const messages = Array.isArray(chat.messages) ? chat.messages : []
      chats.push({
        visitor,
        chapterId,
        chatId: name.replace(/\.json$/, ''),
        title: messages.find((m) => m.speaker === 'You')?.text || 'New conversation',
        questions: messages.filter((m) => m.speaker === 'You').length,
        updatedAt: chat.updatedAt || null,
      })
    }
  }
}

// Check the ids in the URL and load that chat (call inside runAsVisitor for req.params.visitor)
async function loadChat(req, res) {
  const { chapterId, chatId } = req.params
  if (!CHAPTER_IDS.includes(chapterId) || !isSafeId(chatId)) {
    res.status(400).json({ error: 'Invalid chapterId or chatId' })
    return null
  }
  try {
    return await readJsonFile(getChatFilePath(chapterId, chatId))
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'Chat not found' })
      return null
    }
    throw err
  }
}

// Runs a handler on the chats of the visitor named in the URL
function asVisitor(handler) {
  return (req, res) => {
    if (!isValidVisitorKey(req.params.visitor)) return res.status(400).json({ error: 'Invalid visitor' })
    return runAsVisitor(req.params.visitor, () => handler(req, res))
  }
}

// One whole conversation
router.get('/admin/chats/:visitor/:chapterId/:chatId', asVisitor(async (req, res) => {
  try {
    const chat = await loadChat(req, res)
    if (chat) res.json(chat)
  } catch (err) {
    console.error('GET /api/admin/chats/:visitor/:chapterId/:chatId failed:', err)
    res.status(500).json({ error: 'Failed to load chat' })
  }
}))

// Delete a whole conversation
router.delete('/admin/chats/:visitor/:chapterId/:chatId', asVisitor(async (req, res) => {
  try {
    const chat = await loadChat(req, res)
    if (!chat) return
    await fs.rm(getChatFilePath(req.params.chapterId, req.params.chatId), { force: true })
    res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/admin/chats/:visitor/:chapterId/:chatId failed:', err)
    res.status(500).json({ error: 'Failed to delete chat' })
  }
}))

// Delete one of the player's messages and Augustus' answer to it. :index is the player's
// message's position in the chat (from GET above).
router.delete('/admin/chats/:visitor/:chapterId/:chatId/messages/:index', asVisitor(async (req, res) => {
  try {
    const chat = await loadChat(req, res)
    if (!chat) return
    const messages = Array.isArray(chat.messages) ? chat.messages : []
    const index = Number(req.params.index)
    if (!Number.isInteger(index) || messages[index]?.speaker !== 'You') {
      return res.status(400).json({ error: 'That is not one of the player’s messages' })
    }
    // The answer is every Augustus message straight after it (normally one; two if it ended the story)
    let end = index + 1
    while (messages[end]?.speaker === 'Augustus') end += 1
    const updated = { ...chat, messages: [...messages.slice(0, index), ...messages.slice(end)] }
    await writeJSONFileSecure(getChatFilePath(req.params.chapterId, req.params.chatId), updated)
    return res.json({ ok: true, chat: updated })
  } catch (err) {
    console.error('DELETE /api/admin/.../messages/:index failed:', err)
    return res.status(500).json({ error: 'Failed to delete message' })
  }
}))

export default router
