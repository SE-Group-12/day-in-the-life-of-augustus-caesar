/**
 * @fileoverview Serves chapter opening text and suggested questions to the client.
 */
import express from 'express'
import { getDialoguePath, isSafeId, readJsonFile } from '../utils/files.js'

// GET /api/dialogue/:chapterId/suggestions: a chapter's opening line and suggested questions

const router = express.Router()

// Send the chapter's suggested replies (question text and whether it raises or lowers favour)
router.get('/dialogue/:chapterId/suggestions', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const dialogue = await readJsonFile(getDialoguePath(chapterId))
    const suggestions = Array.isArray(dialogue.suggestedReplies) ? dialogue.suggestedReplies : []
    return res.json({
      openingLine: dialogue.introSummary || dialogue.openingLine || '',
      suggestions: suggestions.map(({ text, tone, topicId }) => ({ text, tone, topicId })),
    })
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Dialogue not found' })
    }
    return res.status(500).json({ error: 'Failed to load suggestions' })
  }
})

export default router
