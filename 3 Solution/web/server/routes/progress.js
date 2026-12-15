/**
 * @fileoverview Reports or resets the current visitor's story progression.
 */
import express from 'express'
import fs from 'node:fs/promises'
import { CHAPTER_LENGTH, CHAPTER_REQUIREMENTS } from '../config.js'
import { describeEnding } from '../services/endings.js'
import { describeChapterProgress, getChapterAccess, loadPlayer } from '../services/player.js'
import { currentVisitorDir } from '../utils/visitor.js'

// The player's progress: read it, or wipe everything to restart the story.

const router = express.Router()

// The player's favour and how far they've got, for the page to display. The same for every chat.
// (The :chatId form is kept so older pages still work; it's ignored.)
router.get(['/progress', '/progress/:chatId'], async (req, res) => {
  try {
    const player = await loadPlayer()
    return res.json({
      favour: player.favour,
      ...(await getChapterAccess(player)),
      chapterProgress: describeChapterProgress(player),
      chapterLength: CHAPTER_LENGTH,
      chapterRequirements: CHAPTER_REQUIREMENTS,
      ending: await describeEnding(player.ending),
    })
  } catch (err) {
    console.error('GET /api/progress failed:', err)
    return res.status(500).json({ error: 'Failed to load progress' })
  }
})

// Restart the whole story: every saved chat in every chapter, and the player's progress, together.
// Only this visitor's story is deleted; other visitors' are untouched.
// (There's deliberately no way to reset a single chapter's progress, or its questions could be
// asked again for more favour. Deleting a chat only removes the conversation log.)
router.delete(['/progress', '/progress/:chatId'], async (req, res) => {
  try {
    await fs.rm(currentVisitorDir(), { recursive: true, force: true })
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/progress failed:', err)
    return res.status(500).json({ error: 'Failed to restart' })
  }
})

export default router
